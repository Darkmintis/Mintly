#!/usr/bin/env node
/**
 * One-command self-hosting for Mintly on Cloudflare.
 *
 *   npx wrangler login     # once, or export CLOUDFLARE_API_TOKEN
 *   npm run setup          # creates D1, migrations, secrets, deploys
 *
 * No interactive questions. Auth comes from wrangler login or
 * CLOUDFLARE_API_TOKEN; use --dry-run to print the exact commands.
 */

import { spawnSync } from 'node:child_process';
import { randomBytes } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';

const args = new Set(process.argv.slice(2));
const DRY_RUN = args.has('--dry-run');
const SKIP_DEPLOY = args.has('--skip-deploy');
const ROTATE_TOKENS = args.has('--rotate-tokens');
const HELP = args.has('--help') || args.has('-h');
const DB_NAME = 'mintly';
const DB_ID_PLACEHOLDER = 'REPLACE_WITH_YOUR_D1_ID';
const SUMMARY_FILE = new URL('../.mintly-setup.json', import.meta.url);
const WRANGLER = process.platform === 'win32' ? 'npx.cmd' : 'npx';

const HELP_TEXT = `Mintly setup - deploy one Worker + one D1 database.

Usage:
  npm run setup                    deploy (requires wrangler login or CLOUDFLARE_API_TOKEN)
  npm run setup -- --dry-run       print the exact Cloudflare commands, change nothing
  npm run setup -- --skip-deploy   create D1/migrations/secrets but do not deploy
  npm run setup -- --rotate-tokens generate new STATS_TOKEN/ADMIN_TOKEN
  npm run setup -- --help          show this help

Auth:
  npx wrangler login
  or: export CLOUDFLARE_API_TOKEN=...   (Workers Scripts:Edit + D1:Edit)

Output:
  Dashboard URL and both tokens; also written to .mintly-setup.json (gitignored).

Cron:
  Retention uses one Cloudflare cron trigger. Free accounts allow 5 total; if
  yours is full, setup redeploys without the cron and keeps ingest working.`;

function log(message = '') {
  process.stdout.write(`${message}\n`);
}

function token() {
  return randomBytes(32).toString('hex');
}

function run(label, command, commandArgs, input, options = {}) {
  if (DRY_RUN) {
    log(`[dry-run] ${command} ${commandArgs.join(' ')}`);
    return { status: 0, stdout: '', stderr: '' };
  }
  log(`\n> ${label}`);
  const result = spawnSync(command, commandArgs, {
    encoding: 'utf8',
    input: input ?? undefined,
    env: { ...process.env, CI: 'true' },
    shell: process.platform === 'win32',
  });
  if (result.stdout) process.stdout.write(result.stdout);
  if (result.stderr) process.stderr.write(result.stderr);
  if (result.status !== 0) {
    if (options.allowFailure) return result;
    log(`\nFAILED: ${label} (exit ${result.status}).`);
    log('  Auth: run `npx wrangler login` or set CLOUDFLARE_API_TOKEN.');
    log('  Docs: docs/getting-started.md');
    process.exit(1);
  }
  return result;
}

function removeCronTrigger() {
  const file = new URL('../wrangler.toml', import.meta.url);
  const source = readFileSync(file, 'utf8');
  const next = source.replace(/\n?\[triggers\][\s\S]*?(?=\n\[|$)/, '\n');
  if (next !== source) {
    writeFileSync(file, next, 'utf8');
    log('  removed [triggers] from wrangler.toml so deploys work without a free cron slot');
  }
}

function capture(commandArgs) {
  return spawnSync(WRANGLER, ['wrangler', ...commandArgs], {
    encoding: 'utf8',
    env: { ...process.env, CI: 'true' },
    shell: process.platform === 'win32',
  });
}

function hasCloudflareAuth() {
  if (process.env.CLOUDFLARE_API_TOKEN) return true;
  const result = capture(['whoami']);
  return result.status === 0;
}

function findExistingDatabase() {
  const result = capture(['d1', 'list', '--json']);
  if (result.status !== 0) return '';
  try {
    const rows = JSON.parse(result.stdout);
    if (!Array.isArray(rows)) return '';
    const match = rows.find((row) => (row.name || row.database_name) === DB_NAME);
    return match ? (match.uuid || match.id || '') : '';
  } catch {
    return '';
  }
}

function patchWranglerToml(databaseId) {
  const file = new URL('../wrangler.toml', import.meta.url);
  const source = readFileSync(file, 'utf8');
  if (source.includes(DB_ID_PLACEHOLDER)) {
    writeFileSync(file, source.replace(DB_ID_PLACEHOLDER, databaseId), 'utf8');
    log('  wrote database_id to wrangler.toml');
  } else {
    log('  wrangler.toml already has a database_id - leaving it as is');
  }
}

function detectDeployUrl(stdout) {
  const match = /https:\/\/[a-z0-9-]+\.[a-z0-9-]+\.workers\.dev/i.exec(stdout);
  return match ? match[0] : '';
}

function readSavedSummary() {
  try {
    if (!existsSync(SUMMARY_FILE)) return null;
    const saved = JSON.parse(readFileSync(SUMMARY_FILE, 'utf8'));
    if (!/^[0-9a-f]{64}$/.test(saved.statsToken || '')) return null;
    if (!/^[0-9a-f]{64}$/.test(saved.adminToken || '')) return null;
    return saved;
  } catch {
    return null;
  }
}

function main() {
  if (HELP) {
    log(HELP_TEXT);
    return;
  }

  log('Mintly setup');
  log('One Worker + one D1 database. No accounts, no third-party analytics.');
  log('');

  if (!DRY_RUN && !hasCloudflareAuth()) {
    log('Cloudflare auth not found.');
    log('  Run: npx wrangler login');
    log('  Or:  export CLOUDFLARE_API_TOKEN=<Workers Scripts:Edit + D1:Edit>');
    log('Then rerun: npm run setup');
    process.exit(1);
  }

  const saved = ROTATE_TOKENS ? null : readSavedSummary();
  const statsToken = saved ? saved.statsToken : token();
  const adminToken = saved ? saved.adminToken : token();
  if (saved) log('Reusing tokens from .mintly-setup.json (use --rotate-tokens to replace).');

  let databaseId = '';
  let stdout = '';
  if (DRY_RUN) {
    run('create D1 database', 'npx', ['wrangler', 'd1', 'create', DB_NAME]);
  } else {
    log('> Checking Cloudflare resources');
    databaseId = findExistingDatabase();
    if (databaseId) {
      log(`  reusing D1 database "${DB_NAME}" (${databaseId})`);
      patchWranglerToml(databaseId);
    } else {
      const create = run('create D1 database', 'npx', ['wrangler', 'd1', 'create', DB_NAME]);
      stdout += create.stdout ?? '';
      const idMatch = /database_id"?\s*[=:]\s*"([0-9a-f-]{36})"/i.exec(stdout);
      if (!idMatch) {
        log('\nCould not read the D1 database id from wrangler output.');
        log('  If the database already exists, paste its id into wrangler.toml manually.');
        process.exit(1);
      }
      patchWranglerToml(idMatch[1]);
    }
  }

  run('apply migrations', 'npx', ['wrangler', 'd1', 'migrations', 'apply', DB_NAME, '--remote'], 'y\n');
  run('set STATS_TOKEN (read-only dashboards)', 'npx', ['wrangler', 'secret', 'put', 'STATS_TOKEN'], `${statsToken}\n`);
  run('set ADMIN_TOKEN (CLI admin actions)', 'npx', ['wrangler', 'secret', 'put', 'ADMIN_TOKEN'], `${adminToken}\n`);

  let deployFailed = false;
  if (!SKIP_DEPLOY) {
    const deploy = run('deploy Worker', 'npx', ['wrangler', 'deploy'], undefined, { allowFailure: true });
    stdout += deploy.stdout ?? '';
    if (deploy.status !== 0) {
      const output = `${deploy.stdout ?? ''}\n${deploy.stderr ?? ''}`;
      if (/cron|schedule|10072/i.test(output)) {
        log('\nThe Worker deployed, but Cloudflare could not add the retention cron.');
        log('  Free accounts allow 5 cron triggers; this account is already at the limit.');
        log('  Redeploying without the cron trigger so ingest and the dashboard work...');
        removeCronTrigger();
        const retry = run('deploy Worker without the retention cron', 'npx', ['wrangler', 'deploy'], undefined, { allowFailure: true });
        stdout += retry.stdout ?? '';
        if (retry.status !== 0) deployFailed = true;
        else log('  deployed without cron. Re-add [triggers] when a free slot is available.');
      } else {
        deployFailed = true;
      }
    }
  }

  const url = detectDeployUrl(stdout) || saved?.url || '';

  if (DRY_RUN) {
    log('\n------------------------------------------------------------');
    log('Dry run complete - nothing was created and no tokens were printed.');
    log('Run `npm run setup` (without --dry-run) to deploy for real.');
    log('------------------------------------------------------------');
    return;
  }

  const summary = {
    url: url || '(check the deploy output above)',
    dashboard: url ? `${url}/dashboard` : '(deploy output)/dashboard',
    statsToken,
    adminToken,
    createdAt: new Date().toISOString(),
  };
  writeFileSync(SUMMARY_FILE, JSON.stringify(summary, null, 2), 'utf8');

  log('\n------------------------------------------------------------');
  log('Mintly is ready.');
  log(`  Dashboard : ${summary.dashboard}`);
  log('  Stats token (paste into the dashboard):');
  log(`    ${statsToken}`);
  log('  Admin token (CLI only - never put it in a website or app):');
  log(`    ${adminToken}`);
  log('');
  log('Next steps:');
  log('  1. Open the dashboard and paste the stats token.');
  log('  2. Create your first app and copy its key:');
  log('       node cli/mintly.mjs app add myapp --json');
  log('  3. Declare the events you send:');
  log('       node cli/mintly.mjs registry add myapp ui_click --dim1 home.cta');
  log('  4. Send an event and refresh the dashboard.');
  log('');
  log('Shell environment:');
  log(`  MINTLY_URL=${url || 'https://your-worker.workers.dev'}`);
  log(`  MINTLY_STATS_TOKEN=${statsToken}`);
  log(`  MINTLY_ADMIN_TOKEN=${adminToken}`);
  log('  PowerShell: $env:MINTLY_URL="..."; $env:MINTLY_STATS_TOKEN="..."; $env:MINTLY_ADMIN_TOKEN="..."');
  log('');
  log('Tokens are also in .mintly-setup.json (gitignored). Back it up, then delete it.');
  log('Guide: docs/getting-started.md');
  log('------------------------------------------------------------');

  if (!existsSync(new URL('../.dev.vars', import.meta.url))) {
    log('\nLocal development: copy .dev.vars.example to .dev.vars and run `npm run dev`.');
  }

  if (deployFailed) {
    log('\nThe Worker deploy failed. Your tokens were saved above; fix the error and run `npm run setup` again.');
    process.exitCode = 1;
  }
}

main();
