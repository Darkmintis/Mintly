/**
 * Scheduled retention: aggregate rows are useful for trends, not forever.
 * The daily cron deletes rows older than RETENTION_DAYS (default 400).
 */
import { deleteEventsBefore } from './db.js';

const DAY_MS = 24 * 60 * 60 * 1000;
const DEFAULT_RETENTION_DAYS = 400;
const MIN_RETENTION_DAYS = 30;
const MAX_RETENTION_DAYS = 3650;

export function retentionDays(env) {
  const parsed = Number.parseInt(env.RETENTION_DAYS ?? '', 10);
  const days = Number.isFinite(parsed) ? parsed : DEFAULT_RETENTION_DAYS;
  return Math.min(MAX_RETENTION_DAYS, Math.max(MIN_RETENTION_DAYS, days));
}

export function retentionCutoff(now = Date.now(), days = DEFAULT_RETENTION_DAYS) {
  return new Date(now - days * DAY_MS).toISOString().slice(0, 10);
}

export async function pruneOldEvents(env, now = Date.now()) {
  const days = retentionDays(env);
  const cutoff = retentionCutoff(now, days);
  await deleteEventsBefore(env, cutoff);
  return { cutoff, days };
}
