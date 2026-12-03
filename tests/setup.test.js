import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SETUP = fileURLToPath(new URL('../scripts/setup.mjs', import.meta.url));

test('setup help lists the supported flags', () => {
  const result = spawnSync(process.execPath, [SETUP, '--help'], { encoding: 'utf8', timeout: 20_000 });
  assert.equal(result.status, 0);
  assert.match(result.stdout, /--dry-run/);
  assert.match(result.stdout, /--skip-deploy/);
  assert.match(result.stdout, /--rotate-tokens/);
  assert.match(result.stdout, /wrangler login/);
});

test('setup dry-run prints the deploy steps without creating or leaking secrets', () => {
  const result = spawnSync(
    process.execPath,
    [SETUP, '--dry-run', '--skip-deploy'],
    { encoding: 'utf8', timeout: 20_000 },
  );

  assert.equal(result.status, 0, result.stderr);
  assert.match(result.stdout, /\[dry-run\] npx wrangler d1 create mintly/);
  assert.match(result.stdout, /\[dry-run\] npx wrangler d1 migrations apply mintly --remote/);
  assert.match(result.stdout, /\[dry-run\] npx wrangler secret put STATS_TOKEN/);
  assert.match(result.stdout, /\[dry-run\] npx wrangler secret put ADMIN_TOKEN/);
  assert.match(result.stdout, /no tokens were printed/i);
  // No real token-looking value (64 hex chars) should be rendered.
  assert.doesNotMatch(result.stdout, /\b[0-9a-f]{64}\b/);
});
