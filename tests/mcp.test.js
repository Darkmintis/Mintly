import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SERVER = fileURLToPath(new URL('../cli/mcp-server.mjs', import.meta.url));
const CLI = fileURLToPath(new URL('../cli/mintly.mjs', import.meta.url));

function startServer(args = [SERVER]) {
  const child = spawn(process.execPath, args, { stdio: ['pipe', 'pipe', 'inherit'] });
  child.stdout.setEncoding('utf8');
  let buffer = '';
  const messages = [];
  const waiters = [];

  child.stdout.on('data', (chunk) => {
    buffer += chunk;
    let index;
    while ((index = buffer.indexOf('\n')) !== -1) {
      const line = buffer.slice(0, index).trim();
      buffer = buffer.slice(index + 1);
      if (!line) continue;
      messages.push(JSON.parse(line));
      for (const waiter of waiters.splice(0)) waiter();
    }
  });

  function send(message) {
    child.stdin.write(`${JSON.stringify(message)}\n`);
  }

  async function next(timeoutMs = 5_000) {
    const start = messages.length;
    await new Promise((resolve, reject) => {
      const timer = setTimeout(() => reject(new Error('MCP response timeout')), timeoutMs);
      waiters.push(() => {
        clearTimeout(timer);
        resolve();
      });
    });
    return messages[start];
  }

  return { child, send, next };
}

function initialize(server) {
  server.send({
    jsonrpc: '2.0',
    id: 1,
    method: 'initialize',
    params: {
      protocolVersion: '2025-06-18',
      capabilities: {},
      clientInfo: { name: 'test', version: '1.0.0' },
    },
  });
  return server.next();
}

test('MCP server initializes and exposes the four Mintly tools', async () => {
  const server = startServer();
  try {
    const init = await initialize(server);
    assert.equal(init.result.serverInfo.name, 'mintly');
    assert.equal(init.result.protocolVersion, '2025-06-18');

    server.send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    const tools = await server.next();
    const names = tools.result.tools.map((tool) => tool.name).sort();
    assert.deepEqual(names, [
      'mintly_add_app',
      'mintly_add_event',
      'mintly_list_apps',
      'mintly_query_stats',
    ]);
  } finally {
    server.child.kill();
  }
});

test('mintly mcp proxies stdio to the bundled server', async () => {
  const server = startServer([CLI, 'mcp']);
  try {
    const init = await initialize(server);
    assert.equal(init.result.serverInfo.name, 'mintly');
  } finally {
    server.child.kill();
  }
});
