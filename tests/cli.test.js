import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn, spawnSync } from 'node:child_process';
import { createServer } from 'node:http';
import { fileURLToPath } from 'node:url';

const CLI = fileURLToPath(new URL('../cli/mintly.mjs', import.meta.url));
const CLEAN_ENV = { MINTLY_URL: '', MINTLY_STATS_TOKEN: '', MINTLY_ADMIN_TOKEN: '' };

function run(args, env = {}) {
  return spawnSync(process.execPath, [CLI, ...args], {
    encoding: 'utf8',
    env: { ...process.env, ...CLEAN_ENV, ...env },
    timeout: 15_000,
  });
}

function runAsync(args, env = {}) {
  return new Promise((resolve) => {
    const child = spawn(process.execPath, [CLI, ...args], {
      env: { ...process.env, ...CLEAN_ENV, ...env },
    });
    let stdout = '';
    let stderr = '';
    child.stdout.setEncoding('utf8');
    child.stderr.setEncoding('utf8');
    child.stdout.on('data', (chunk) => { stdout += chunk; });
    child.stderr.on('data', (chunk) => { stderr += chunk; });
    child.on('close', (status) => resolve({ status, stdout, stderr }));
  });
}

test('mintly help and version work without configuration', () => {
  const help = run(['help']);
  assert.equal(help.status, 0);
  assert.match(help.stdout, /Usage:/);
  assert.match(help.stdout, /mintly stats/);

  const version = run(['version']);
  assert.equal(version.status, 0);
  assert.match(version.stdout, /mintly \d+\.\d+\.\d+/);
});

test('missing deployment URL exits 1 with a useful message', () => {
  const result = run(['stats', '--json']);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /missing deployment URL/);
});

test('app list reads the API and prints JSON', async () => {
  const server = createServer((req, res) => {
    if (req.url !== '/v1/apps') {
      res.writeHead(404).end();
      return;
    }
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ apps: [{ app: 'demo', name: 'Demo' }] }));
  });
  await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
  const { port } = server.address();

  try {
    const result = await runAsync(
      ['app', 'list', '--url', `http://127.0.0.1:${port}`, '--token', 'test-token', '--json'],
      { MINTLY_URL: `http://127.0.0.1:${port}` },
    );
    assert.equal(result.status, 0, result.stderr);
    const body = JSON.parse(result.stdout);
    assert.deepEqual(body.apps, [{ app: 'demo', name: 'Demo' }]);
  } finally {
    await new Promise((resolve) => server.close(resolve));
  }
});

test('usage errors exit 1 and network errors exit 2', () => {
  const usage = run(['app', 'add']);
  assert.equal(usage.status, 1);
  assert.match(usage.stderr, /app add/);

  const network = run(['app', 'list', '--url', 'http://127.0.0.1:1', '--token', 't']);
  assert.equal(network.status, 2);
});
