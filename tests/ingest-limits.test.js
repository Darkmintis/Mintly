import test from 'node:test';
import assert from 'node:assert/strict';

import { checkRateLimit } from '../src/ratelimit.js';
import worker from '../src/index.js';
import { FakeD1 } from './helpers/fake-d1.js';

const ORIGIN = 'https://mintly.test';
const ADMIN_TOKEN = 'b'.repeat(64);
const STATS_TOKEN = 'a'.repeat(64);

function makeEnv(overrides = {}) {
  return {
    DB: new FakeD1(),
    STATS_TOKEN,
    ADMIN_TOKEN,
    DEFAULT_RANGE_DAYS: '7',
    REGISTRY_ENFORCE: '0',
    ...overrides,
  };
}

async function createApp(env, app) {
  const res = await worker.fetch(new Request(`${ORIGIN}/v1/apps`, {
    method: 'POST',
    headers: { Authorization: `Bearer ${ADMIN_TOKEN}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ app, name: app }),
  }), env);
  assert.equal(res.status, 201);
  return res.json();
}

function sendEvent(env, key, ip, event = 'app_open') {
  return worker.fetch(new Request(`${ORIGIN}/v1/event`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-App-Key': key,
      'CF-Connecting-IP': ip,
    },
    body: JSON.stringify({ event }),
  }), env);
}

test('checkRateLimit blocks after the limit and reports retryAfter', () => {
  const key = `unit:${Date.now()}:${Math.random()}`;
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  assert.equal(checkRateLimit(key, 2, 60_000).allowed, true);
  const blocked = checkRateLimit(key, 2, 60_000);
  assert.equal(blocked.allowed, false);
  assert.ok(blocked.retryAfter > 0);
  assert.equal(checkRateLimit(`${key}:other`, 1, 60_000).allowed, true);
});

test('pre-auth IP limit stops requests before authentication', async () => {
  const env = makeEnv({ INGEST_IP_PER_MINUTE: '1' });
  const app = await createApp(env, 'iplimit');
  const ip = '198.51.100.10';

  assert.equal((await sendEvent(env, app.key, ip)).status, 202);
  assert.equal((await sendEvent(env, app.key, ip)).status, 429);
  // A different IP is unaffected.
  assert.equal((await sendEvent(env, app.key, '198.51.100.11')).status, 202);
});

test('per-app limit stops a leaked key used from many IPs', async () => {
  const env = makeEnv({ INGEST_APP_PER_MINUTE: '2' });
  const app = await createApp(env, 'applimit');

  assert.equal((await sendEvent(env, app.key, '203.0.113.1')).status, 202);
  assert.equal((await sendEvent(env, app.key, '203.0.113.2')).status, 202);
  assert.equal((await sendEvent(env, app.key, '203.0.113.3')).status, 429);
});

test('invalid keys do not bypass the IP limit', async () => {
  const env = makeEnv({ INGEST_IP_PER_MINUTE: '1' });
  const ip = '198.51.100.99';

  const first = await sendEvent(env, 'mk_not_a_real_key_000000000000', ip);
  assert.equal(first.status, 401);
  const second = await sendEvent(env, 'mk_not_a_real_key_000000000000', ip);
  assert.equal(second.status, 429);
});
