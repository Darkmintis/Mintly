/**
 * Type definitions for @darkmintis/mintly.
 */

export interface MintlyOptions {
  /** Mintly Worker origin, e.g. https://mintly.you.workers.dev */
  url: string;
  /** Public ingest key for this app (mk_...). Never an admin/stats token. */
  key: string;
  /** App slug, echoed on the client object. */
  app?: string;
  /** Custom fetch (tests, older runtimes). Defaults to global fetch. */
  fetchImpl?: typeof fetch;
  /** Flush interval in ms. Default 4000. */
  flushIntervalMs?: number;
  /** Max events per flush. Default 8. */
  maxBatch?: number;
  /** Max queued events before dropping the oldest. Default 100. */
  maxQueue?: number;
}

export interface Mintly {
  /** App slug passed to createMintly. */
  readonly app?: string;
  /** Queue a custom event. count is clamped to 1..100. */
  event(event: string, dim1?: string, dim2?: string, count?: number): void;
  /** Queue ui_click with dim1 = button. */
  click(button: string, options?: { dim2?: string }): void;
  /** Queue app_open. */
  appOpen(options?: { dim2?: string }): void;
  /** Send queued events now. */
  flush(): Promise<void>;
  /** Stop the flush timer and flush. */
  close(): Promise<void>;
  /** Queued + in-flight event count. */
  readonly pending: number;
}

export function createMintly(options: MintlyOptions): Mintly;
export default createMintly;
