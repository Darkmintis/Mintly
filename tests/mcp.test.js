import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const SERVER = fileURLToPath(new URL('../cli/mcp-server.mjs', import.meta.url));

function startServer() {
  const child = spawn(process.execPath, [SERVER], { stdio: ['pipe', 'pipe', 'inherit'] });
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
      const message = JSON.parse(line);
      messages.push(message);
      for (const waiter of waiters.splice(0)) waiter();
    }
  });

  function send(message) {
    child.stdin.write(`${JSON.stringify(message)}\n`);
  }

  async function next(timeoutMs = 5_000) {
    const start = messages.length;
    if (messages.length > start) return messages[start];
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

test('MCP server initializes and exposes the four Mintly tools', async () => {
  const { child, send, next } = startServer();
  try {
    send({
      jsonrpc: '2.0',
      id: 1,
      method: 'initialize',
      params: {
        protocolVersion: '2025-06-18',
        capabilities: {},
        clientInfo: { name: 'test', version: '1.0.0' },
      },
    });
    const init = await next();
    assert.equal(init.result.serverInfo.name, 'mintly');
    assert.equal(init.result.protocolVersion, '2025-06-18');

    send({ jsonrpc: '2.0', id: 2, method: 'tools/list' });
    const tools = await next();
    const names = tools.result.tools.map((tool) => tool.name).sort();
    assert.deepEqual(names, [
      'mintly_add_app',
      'mintly_add_event',
      'mintly_list_apps',
      'mintly_query_stats',
    ]);
  } finally {
    child.kill();
  }
});
