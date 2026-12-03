# @darkmintis/mintly

Tiny, dependency-free SDK for [Mintly](../../README.md) — privacy-first, anonymous
product analytics on Cloudflare (one Worker + one D1).

- **No cookies, no identifiers.** Events are names, button ids and counts.
- **Fire-and-forget.** Analytics never breaks or slows the host app.
- **Batched, capped, best-effort.** Queue is bounded; failed flushes are dropped.
- **Local-day buckets.** Sends the viewer's timezone offset (never stored).

## Install

```bash
npm install @darkmintis/mintly
```

Browser, Node 20+, Deno/Bun, React Native (global `fetch` required).

## Use

```js
import { createMintly } from '@darkmintis/mintly';

const mintly = createMintly({
  url: 'https://mintly.you.workers.dev',
  app: 'blink',
  key: 'mk_your_app_key', // public ingest key; safe to ship in a client
});

mintly.appOpen({ dim2: 'android' });
mintly.click('home.red_button', { dim2: 'android' });
mintly.event('share_created', 'privacy', 'android');
mintly.event('receive_completed', 'single');

// On app shutdown / page hide (optional)
await mintly.close();
```

`key` is an ingest key, not a secret: it can only increment counters for one
app. Never put a `STATS_TOKEN` or `ADMIN_TOKEN` in a client.

## API

| method | description |
|---|---|
| `mintly.event(name, dim1?, dim2?, count?)` | queue a custom event (`count` 1–100, default 1) |
| `mintly.click(button, { dim2? })` | queue `ui_click` with `dim1 = button` |
| `mintly.appOpen({ dim2? })` | queue `app_open` |
| `mintly.flush()` | send queued events now |
| `mintly.close()` | stop the timer and flush |
| `mintly.pending` | queued + in-flight event count |

Options: `flushIntervalMs` (4000), `maxBatch` (8), `maxQueue` (100), and
`fetchImpl` for tests/older runtimes.

Event/dim grammar is enforced server-side: `event` matches
`^[a-z][a-z0-9_]{1,39}$`; `dim1`/`dim2` are lowercase identifiers
(`home.red_button`, `android`, `privacy`). Free text, emails, URLs and user ids
are rejected — that is the point.

## Privacy

The SDK sends: event name, two optional identifiers you choose, a count, the
app key, and the timezone offset used to pick the local day bucket. It does not
read cookies, local storage, screen size, user agent, IP or device ids. The
Worker stores only UTC-daily aggregate counts (`app, day, event, dim1, dim2,
count`). See [SECURITY.md](../../SECURITY.md) and the [API docs](../../docs/api.md).

## Flutter / React Native

A Flutter helper lives in [`examples/flutter/mintly.dart`](../../examples/flutter)
and a React Native helper in [`examples/react-native/mintly.js`](../../examples/react-native).
Both send the same wire format.

## License

MIT
