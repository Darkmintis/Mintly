import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

function readJson(relative) {
  return JSON.parse(readFileSync(new URL(relative, import.meta.url), 'utf8'));
}

const server = readJson('../server.json');
const cli = readJson('../cli/package.json');

test('the MCP registry manifest points at the published CLI', () => {
  assert.equal(server.name, 'io.github.Darkmintis/mintly');
  assert.equal(server.version, cli.version);
  assert.equal(server.repository.source, 'github');
  assert.equal(server.repository.url, 'https://github.com/Darkmintis/Mintly');

  const pkg = server.packages[0];
  assert.equal(pkg.registry_type, 'npm');
  assert.equal(pkg.identifier, cli.name);
  assert.equal(pkg.version, cli.version);
  assert.equal(pkg.transport.type, 'stdio');
  assert.equal(pkg.runtime_hint, 'npx');
  assert.deepEqual(pkg.package_arguments, [{ type: 'positional', value: 'mcp' }]);
  assert.deepEqual(pkg.environment_variables.map((entry) => entry.name), [
    'MINTLY_URL',
    'MINTLY_STATS_TOKEN',
    'MINTLY_ADMIN_TOKEN',
  ]);
});
