import test from 'node:test';
import assert from 'node:assert/strict';

import { pruneOldEvents, retentionCutoff, retentionDays } from '../src/cleanup.js';
import { upsertEvent } from '../src/db.js';
import { FakeD1 } from './helpers/fake-d1.js';

const DAY_MS = 24 * 60 * 60 * 1000;

function makeEnv(overrides = {}) {
  return { DB: new FakeD1(), ...overrides };
}

test('retentionDays clamps configuration to 30-3650 and defaults to 400', () => {
  assert.equal(retentionDays({}), 400);
  assert.equal(retentionDays({ RETENTION_DAYS: '90' }), 90);
  assert.equal(retentionDays({ RETENTION_DAYS: '1' }), 30);
  assert.equal(retentionDays({ RETENTION_DAYS: '99999' }), 3650);
  assert.equal(retentionDays({ RETENTION_DAYS: 'nope' }), 400);
});

test('retentionCutoff subtracts whole days', () => {
  const now = Date.UTC(2026, 11, 3);
  assert.equal(retentionCutoff(now, 30), '2026-11-03');
});

test('pruneOldEvents deletes only rows older than the cutoff', async () => {
  const env = makeEnv({ RETENTION_DAYS: '30' });
  const now = Date.UTC(2026, 11, 3);

  await upsertEvent(env, { app: 'demo', day: '2026-10-01', event: 'app_open', dim1: '', dim2: '', count: 1 });
  await upsertEvent(env, { app: 'demo', day: '2026-12-01', event: 'app_open', dim1: '', dim2: '', count: 2 });

  const result = await pruneOldEvents(env, now);
  assert.equal(result.cutoff, '2026-11-03');

  const remaining = [...env.DB.events.values()];
  assert.equal(remaining.length, 1);
  assert.equal(remaining[0].day, '2026-12-01');
  assert.equal(remaining[0].count, 2);
});

test('pruneOldEvents is a no-op when everything is inside the window', async () => {
  const env = makeEnv();
  const now = Date.now();
  const recent = new Date(now - 2 * DAY_MS).toISOString().slice(0, 10);
  await upsertEvent(env, { app: 'demo', day: recent, event: 'app_open', dim1: '', dim2: '', count: 1 });

  await pruneOldEvents(env, now);
  assert.equal(env.DB.events.size, 1);
});
