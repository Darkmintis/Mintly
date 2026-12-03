import test from 'node:test';
import assert from 'node:assert/strict';

import createMintly, { createMintly as namedCreateMintly } from '../sdk/js/index.js';

function recorder() {
  const calls = [];
  return {
    calls,
    fetchImpl: async (url, init) => {
      calls.push({ url, init, body: JSON.parse(init.body) });
      return { ok: true };
    },
  };
}

function makeClient(fetchImpl, options = {}) {
  return createMintly({
    url: 'https://mintly.test/',
    key: 'mk_test_key',
    app: 'demo',
    fetchImpl,
    flushIntervalMs: 60_000,
    maxBatch: 8,
    ...options,
  });
}

test('SDK batches events and sends the app key and timezone', async () => {
  const { calls, fetchImpl } = recorder();
  const mintly = makeClient(fetchImpl);

  mintly.click('home.red_button', { dim2: 'android' });
  mintly.event('share_created', 'privacy', 'android', 3);
  assert.equal(mintly.pending, 2);

  await mintly.flush();
  assert.equal(mintly.pending, 0);
  assert.equal(calls.length, 2);
  assert.equal(calls[0].url, 'https://mintly.test/v1/event');
  assert.equal(calls[0].init.headers['X-App-Key'], 'mk_test_key');
  assert.match(calls[0].init.headers['X-Mintly-Tz'], /^-?\d+$/);
  assert.deepEqual(calls[0].body, { event: 'ui_click', dim1: 'home.red_button', dim2: 'android', count: 1 });
  assert.deepEqual(calls[1].body, { event: 'share_created', dim1: 'privacy', dim2: 'android', count: 3 });

  await mintly.close();
});

test('SDK clamps the count to 1..100', async () => {
  const { calls, fetchImpl } = recorder();
  const mintly = makeClient(fetchImpl, { maxQueue: 10 });

  mintly.event('a_event', '', '', 999);
  await mintly.flush();
  assert.equal(calls[0].body.count, 100);
  await mintly.close();
});

test('SDK drops the oldest event when the queue is full and ignores events after close', async () => {
  const { calls, fetchImpl } = recorder();
  const mintly = makeClient(fetchImpl, { maxBatch: 100, maxQueue: 2 });

  mintly.event('a_event');
  mintly.event('b_event');
  mintly.event('c_event');
  await mintly.flush();
  assert.deepEqual(calls.map((call) => call.body.event), ['b_event', 'c_event']);

  await mintly.close();
  mintly.event('late_event');
  assert.equal(mintly.pending, 0);
});

test('SDK requires url and key and exposes named plus default creation', () => {
  assert.throws(() => createMintly({ key: 'k' }), /url is required/);
  assert.throws(() => createMintly({ url: 'https://x.test' }), /key is required/);
  assert.equal(namedCreateMintly, createMintly);
});
