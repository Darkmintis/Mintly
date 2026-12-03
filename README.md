# Mintly

[![CI](https://github.com/Darkmintis/Mintly/actions/workflows/ci.yml/badge.svg)](https://github.com/Darkmintis/Mintly/actions/workflows/ci.yml)
[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![npm SDK](https://img.shields.io/npm/v/%40darkmintis%2Fmintly?label=%40darkmintis%2Fmintly)](https://www.npmjs.com/package/@darkmintis/mintly)
[![npm CLI](https://img.shields.io/npm/v/%40darkmintis%2Fmintly-cli?label=%40darkmintis%2Fmintly-cli)](https://www.npmjs.com/package/@darkmintis/mintly-cli)

**Privacy-first, anonymous product analytics for Cloudflare Workers.**

Self-host in a few minutes: **one Worker + one D1 database**. Count the things
that matter - clicks, app opens, button taps, feature use - without cookies,
consent banners, user IDs, device IDs, IPs, or third-party scripts.

> Status: **v0.1.0 released**, Cloudflare-only. MIT licensed. Agent-first by design.
> Runs on **Node 24** (see `.nvmrc`); the CLI and tests also work on Node 20+.

![Mintly dashboard showing totals, daily events, most clicked buttons and events](docs/dashboard.png)

## Why Mintly

- **Answers the useful question:** "Which button/screen/feature do people
  actually use?" with daily counters and top-button rankings.
- **No surveillance by construction.** Events are `app + event + dim1 + dim2 +
  count`. There is nothing personal to leak, sell, or misuse.
- **Boring to run.** One Worker, one D1, static dashboard, no build step for
  deployment, free-tier friendly (D1 Free: 100k row writes/day).
- **Agent-first.** The CLI is a stable, `--json` interface, and an MCP server
  lets coding agents set up and query Mintly without manual dashboard clicks.
- **Not tied to one platform.** HTTP API plus copy-paste helpers for Flutter,
  React Native, and the web; the optional JS SDK is 0 dependencies.
- **Deliberately not** a session/retention/heatmap/replay tool. Those need
  identifiers; Mintly refuses them.

## Who it's for

- Indie developers and small teams who want to know which buttons/screens get
  used without adding a tracking SDK, cookie banner or vendor account.
- Privacy-sensitive products (health, finance, kids, internal tools) where
  aggregate counts are enough and user-level analytics is a liability.
- Agent-heavy workflows: the CLI/MCP server let an agent create apps, declare
  event names and read stats end-to-end.

**Not for:** funnels, session replay, heatmaps, retention cohorts, A/B tests or
per-user timelines. Those require identity; Mintly will not add it.

## How it compares

| | Mintly | Plausible | Umami | GA4 |
|---|---|---|---|---|
| Hosting | Cloudflare Workers + D1 (yours) | self-host or cloud | self-host or cloud | Google-hosted |
| Cookies / consent banner | none | none by default | none by default | cookies + consent |
| Data kept | daily aggregate counts only | pageviews + events | pageviews + events | full event/user data |
| Per-user analysis | **no, by design** | limited | limited | yes |
| Cost | Cloudflare free tier | paid cloud / VPS | paid cloud / VPS | free (ad-tech trade-off) |
| Ops | one Worker + one D1 | server + DB | server + DB | none |

Pick Plausible/Umami if you need page-level traffic reports and funnels. Pick
Mintly if you want "which in-product action happened, how often" on your own
Cloudflare account, with no identity anywhere in the schema.

## Packages

This repo contains the Worker plus two independently published npm packages:

| Path | Package | Purpose |
|---|---|---|
| repo root | `mintly-worker` (**private**) | Worker, D1 migrations, dashboard, tests - never published |
| `sdk/js` | `@darkmintis/mintly` | Zero-dependency browser/Node SDK |
| `cli` | `@darkmintis/mintly-cli` | CLI + MCP stdio server (`bin: mintly`) |

`npm publish` must be run from `sdk/js` or `cli` (or via the tag workflow), never
from the repo root.

## Quick start (self-host)

Requirements: **Node 20+** and a **Cloudflare account**. There is no `npm install` - Mintly has zero runtime dependencies.

1. Authenticate once:

   ```bash
   npx wrangler login
   # or: export CLOUDFLARE_API_TOKEN=... (Workers Scripts:Edit + D1:Edit)
   ```

2. Deploy:

   ```bash
   npm run setup
   ```

   Setup detects your Wrangler login (no API token export needed), creates or
   reuses the `mintly` D1 database, applies migrations, sets both secrets,
   deploys the Worker, then prints the dashboard URL and tokens. It also writes
   `.mintly-setup.json` (gitignored). Re-running setup reuses the existing D1 and
   tokens; add `--rotate-tokens` to replace them.

   Preview the exact commands without changing anything:

   ```bash
   npm run setup -- --dry-run
   ```

3. Open the dashboard URL and paste the **stats token**.

4. Create an app and copy its key (shown once):

   ```bash
   export MINTLY_URL=https://mintly.<you>.workers.dev
   export MINTLY_STATS_TOKEN=...
   export MINTLY_ADMIN_TOKEN=...
   node cli/mintly.mjs app add myapp --json
   ```

   PowerShell:

   ```powershell
   $env:MINTLY_URL = "https://mintly.<you>.workers.dev"
   $env:MINTLY_STATS_TOKEN = "..."
   $env:MINTLY_ADMIN_TOKEN = "..."
   node cli/mintly.mjs app add myapp --json
   ```

5. Declare the events/buttons you send (optional, catches typos):

   ```bash
   node cli/mintly.mjs registry add myapp ui_click \
     --dim1 home.cta,home.pricing
   ```

6. Send events and refresh the dashboard:

   ```bash
   curl -X POST "$MINTLY_URL/v1/event" \
     -H "Content-Type: application/json" \
     -H "X-App-Key: mk_your_key" \
     -d '{"event":"ui_click","dim1":"home.cta","dim2":"web"}'
   ```

Step-by-step guide with expected output and troubleshooting:
[`docs/getting-started.md`](docs/getting-started.md). Manual Cloudflare setup
fallback is documented there too.

## Use it in your project

One Mintly deployment serves all your apps; create one app per project and keep
the app key in that project's config.

```js
import { createMintly } from './Mintly/sdk/js/index.js';

const mintly = createMintly({
  url: 'https://mintly.you.workers.dev',
  app: 'myapp',
  key: 'mk_...', // public ingest key; safe in client code
});

mintly.appOpen({ dim2: 'web' });
mintly.click('home.cta', { dim2: 'web' });
mintly.event('signup_completed', 'pro');
```

Install the SDK:

```bash
npm install @darkmintis/mintly
```

Use **only** the app key in client code. `STATS_TOKEN` and `ADMIN_TOKEN` are
server-side credentials: never ship them in a website, app, or public repo.

Integrations live in [`examples/`](examples): Flutter, React Native and web.
The wire format is plain HTTP if your stack is not covered.

## How it works

```
app / web / backend ──POST /v1/event (X-App-Key)──► Mintly Worker
                                                       │
dashboard ◄──GET /v1/stats (Bearer STATS_TOKEN)──► D1 (events_daily counters)
```

- App keys are stored **hashed**. The plaintext key is returned once.
- The **Worker assigns the UTC day**; clients never send timestamps.
- `STATS_TOKEN` is **read-only**; `ADMIN_TOKEN` creates apps and edits the
  registry. Dashboard sessions only ever hold the read-only token.
- Each ingest request increments one daily aggregate row.

Data model (see [`migrations/0001_init.sql`](migrations/0001_init.sql)):

| table | holds |
|---|---|
| `apps` | app slug, display name, hashed key |
| `registry` | declared events + allowed button ids |
| `events_daily` | `app, day, event, dim1, dim2, count` |

## Dashboard

Served by the same Worker, same origin, strict CSP (`default-src 'none'`), no
cookies, no external assets:

- **Overview** - totals, daily chart with dates/counts and a daily data table,
  per-app counts, top buttons.
- **App view** - top buttons with bars, event breakdown, approximate CTR
  (`ui_click / screen_view`), unregistered-label warnings.
- **Registry** - read-only list of declared events/buttons (CLI manages it).
- **Settings** - default app (saved in the browser), local timezone, token
  (masked), endpoints, curl snippets, CLI examples.

The default app in Settings is what opens next time. Changing the app in the
header only changes the current view; it does not overwrite your default.
Mintly stores **daily counts only**, so the chart shows dates and event counts,
not clock times. Day buckets follow the local calendar of whoever sends the
event; the dashboard displays your local time.

Preview it locally with seeded demo data (no Cloudflare account, no network):

```bash
npm run preview   # http://127.0.0.1:8787/dashboard - token: preview-local-token
```

The preview runs the real Worker code against an in-memory D1 stand-in with two
weeks of demo data for four apps (Blink, Flare, NeverEnd, LinkMesh).

## Agent usage

```bash
node cli/mintly.mjs app add blink --json          # { app, key }
node cli/mintly.mjs registry add blink ui_click --dim1 home.red_button
node cli/mintly.mjs stats --app blink --days 7 --group dim1 --json
node cli/mintly.mjs mcp                           # MCP stdio server
```

MCP tools: `mintly_list_apps`, `mintly_query_stats`, `mintly_add_app`,
`mintly_add_event`. Point agents at [`AGENTS.md`](AGENTS.md) for repo rules and
end-to-end workflows, or [`llms.txt`](llms.txt) for a compact machine-readable
map.

Client config (Claude Desktop, Cursor, etc.) - requires Node 20+:

```json
{
  "mcpServers": {
    "mintly": {
      "command": "npx",
      "args": ["-y", "@darkmintis/mintly-cli", "mcp"],
      "env": {
        "MINTLY_URL": "https://mintly.<you>.workers.dev",
        "MINTLY_STATS_TOKEN": "read-only token",
        "MINTLY_ADMIN_TOKEN": "admin token"
      }
    }
  }
}
```

CLI via npx: `npx @darkmintis/mintly-cli <command>`, and
`npx @darkmintis/mintly-cli mcp` as the MCP stdio server command.

## Privacy

Mintly stores **aggregate counts only**. No IP addresses, user agents, cookies,
user IDs, device IDs, referrers, or file contents. Day buckets follow the
sender's local calendar date; the timezone offset itself is never stored. No
telemetry inside Mintly itself. Nothing is sent to a third party - you own the
Worker, the database and the dashboard. See [`SECURITY.md`](SECURITY.md).

## Cloudflare-only (for now)

Mintly targets Cloudflare Workers + D1 because it makes self-hosting a five
minute, free-tier operation. The storage layer is isolated in `src/db.js` so a
second backend can be added without touching handlers.

## Docs

- [API reference](docs/api.md)
- [Getting started](docs/getting-started.md)
- [Self-hosting guide](docs/self-hosting.md)
- [Agent guide](AGENTS.md)
- [Agent map (llms.txt)](llms.txt)
- [Releasing the SDK and CLI](docs/releasing.md)
- [Security policy](SECURITY.md)
- [Contributing](CONTRIBUTING.md)
- [Code of conduct](CODE_OF_CONDUCT.md)

## License

MIT - see [LICENSE](LICENSE).
