import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import worker from '../src/index.js';

function readJson(relative) {
  return JSON.parse(readFileSync(new URL(relative, import.meta.url), 'utf8'));
}

const root = readJson('../package.json');
const sdk = readJson('../sdk/js/package.json');
const cli = readJson('../cli/package.json');

test('the repo root stays private and is not publishable', () => {
  assert.equal(root.private, true);
  assert.equal(root.name, 'mintly-worker');
  assert.equal(root.bin, undefined);
});

test('published packages have the expected names, versions and files', () => {
  assert.equal(sdk.name, '@darkmintis/mintly');
  assert.equal(cli.name, '@darkmintis/mintly-cli');
  assert.equal(sdk.version, cli.version);
  assert.equal(sdk.version, root.version);

  assert.equal(sdk.publishConfig.access, 'public');
  assert.equal(cli.publishConfig.access, 'public');
  assert.ok(sdk.files.includes('index.d.ts'));
  assert.ok(sdk.files.includes('README.md'));
  assert.ok(cli.files.includes('mcp-server.mjs'));
  assert.ok(cli.files.includes('README.md'));
  assert.equal(cli.bin.mintly, 'mintly.mjs');
});

test('the /health version matches the package version', async () => {
  const response = await worker.fetch(
    new Request('https://mintly.test/health'),
    { REGISTRY_ENFORCE: '0' },
  );
  assert.equal(response.status, 200);
  const body = await response.json();
  assert.equal(body.version, root.version);
});
