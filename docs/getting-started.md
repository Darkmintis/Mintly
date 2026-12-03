# Getting started with Mintly

Mintly is a self-hosted, privacy-first analytics Worker. You deploy it once to
your own Cloudflare account, then send aggregate events from any project.

- One Worker + one D1 database.
- No accounts, cookies, IPs or user/device identifiers in the data model.
- The dashboard is served from the same Worker.
- Everything here works on Windows, macOS and Linux; PowerShell notes included.

## Before you start

| Requirement | Notes |
|---|---|
| Node.js 20+ | `node --version`; Node 24 recommended |
| Cloudflare account | the free plan is enough |
| Git | only needed to clone the repo |
| No `npm install` | Mintly has zero runtime dependencies |

You need one of:

```bash
npx wrangler login
# or
export CLOUDFLARE_API_TOKEN=...   # Workers Scripts:Edit + D1:Edit
```

`npm run setup` detects either one. You do **not** need to export a token if
you used `wrangler login`.

## 1. Get the repo

```bash
git clone https://github.com/Darkmintis/Mintly.git
cd Mintly
```

Want to look around without Cloudflare? Jump to [Local preview](#local-preview).

## 2. Deploy

```bash
npm run setup
```

What it does:

1. Detects your Wrangler login or `CLOUDFLARE_API_TOKEN`.
2. Creates the `mintly` D1 database, or reuses it if it already exists.
3. Writes the database id into `wrangler.toml`.
4. Applies migrations under `migrations/`.
5. Sets `STATS_TOKEN` (read-only) and `ADMIN_TOKEN` (admin).
6. Deploys the Worker.
7. Prints the dashboard URL, both tokens and the next commands.
8. Saves the URL/tokens to `.mintly-setup.json` (gitignored).

Re-running setup reuses the saved D1 database and tokens. If you want fresh
tokens, run:

```bash
npm run setup -- --rotate-tokens
```

Preview all Cloudflare commands without changing anything:

```bash
npm run setup -- --dry-run
```

Show all options:

```bash
npm run setup -- --help
```

### Expected output

```text
Mintly is ready.
  Dashboard : https://mintly.<you>.workers.dev/dashboard
  Stats token (paste into the dashboard):
    <64 hex characters>
  Admin token (CLI only - never put it in a website or app):
    <64 hex characters>

Next steps:
  1. Open the dashboard and paste the stats token.
  2. Create your first app and copy its key:
       node cli/mintly.mjs app add myapp --json
...
```

Store the tokens in your password manager. Delete `.mintly-setup.json` after
copying them; it is gitignored, but it is still a secret.

### Manual deployment (fallback)

If the script cannot run in your environment:

```bash
npx wrangler d1 create mintly
# copy database_id into wrangler.toml

npx wrangler d1 migrations apply mintly --remote
npx wrangler secret put STATS_TOKEN
npx wrangler secret put ADMIN_TOKEN
npx wrangler deploy
```

Then open `https://<worker>/dashboard` and paste `STATS_TOKEN`.

## 3. Open the dashboard

The setup output includes a dashboard URL like:

```text
https://mintly.<you>.workers.dev/dashboard
```

Paste the **stats token** when prompted. It is stored in `sessionStorage` only.
The dashboard shows:

- Overview: totals, daily chart with dates/counts, top buttons, event table.
- Registry: declared events and button ids.
- Settings: default app, token, deployment URL, curl/CLI examples.

### Default app behavior

- **Settings -> Default app** chooses which app opens next time.
- Changing the app in the header only changes the current view.
- Changing the header app does **not** overwrite your default.

## 4. Create an app and send an event

Set the environment variables printed by setup:

```bash
export MINTLY_URL=https://mintly.<you>.workers.dev
export MINTLY_STATS_TOKEN=...
export MINTLY_ADMIN_TOKEN=...
```

PowerShell:

```powershell
$env:MINTLY_URL = "https://mintly.<you>.workers.dev"
$env:MINTLY_STATS_TOKEN = "..."
$env:MINTLY_ADMIN_TOKEN = "..."
```

Create an app. The key is shown once:

```bash
node cli/mintly.mjs app add myapp --json
# {"app":"myapp","key":"mk_..."}
```

Declare the events/buttons you will send (optional, but catches typos):

```bash
node cli/mintly.mjs registry add myapp ui_click --dim1 home.cta,home.pricing
node cli/mintly.mjs registry add myapp app_open
```

Send an event:

```bash
curl -X POST "$MINTLY_URL/v1/event" \
  -H "Content-Type: application/json" \
  -H "X-App-Key: mk_your_key" \
  -d '{"event":"ui_click","dim1":"home.cta","dim2":"web"}'
```

PowerShell curl alternative:

```powershell
Invoke-RestMethod -Method Post -Uri "$env:MINTLY_URL/v1/event" `
  -Headers @{ 'X-App-Key' = 'mk_your_key' } `
  -ContentType 'application/json' `
  -Body '{"event":"ui_click","dim1":"home.cta","dim2":"web"}'
```

Refresh the dashboard. Events are aggregated into the local calendar day.

Check from the CLI:

```bash
node cli/mintly.mjs stats --app myapp --days 7 --group dim1 --json
```

## 5. Instrument a project

### JavaScript / TypeScript

Until the npm release is public, import the SDK from the repo:

```js
import { createMintly } from './Mintly/sdk/js/index.js';

const mintly = createMintly({
  url: 'https://mintly.<you>.workers.dev',
  app: 'myapp',
  key: 'mk_...', // public ingest key
});

mintly.appOpen({ dim2: 'web' });
mintly.click('home.cta', { dim2: 'web' });
mintly.event('signup_completed', 'pro');
```

After publishing: `npm install @darkmintis/mintly`.

### Flutter / React Native / other

Copy `examples/flutter/mintly.dart` or `examples/react-native/mintly.js`, or send
the HTTP request directly. The full API is in [`docs/api.md`](api.md).

Only the app key belongs in client code. Keep `STATS_TOKEN` and `ADMIN_TOKEN`
on the server/CLI side.

## Local preview

See the dashboard with seeded demo data, no Cloudflare account and no network:

```bash
npm run preview
```

Open `http://127.0.0.1:8787/dashboard` and use `preview-local-token`. Stop with
`Ctrl+C`. If the port is busy, the script prints the next available port.

## Setup with an AI agent

Agents should read [`AGENTS.md`](../AGENTS.md) and [`llms.txt`](../llms.txt).
The non-interactive path is:

```bash
export CLOUDFLARE_API_TOKEN=...
npm run setup -- --dry-run     # confirm the plan first
npm run setup
```

Do not let an agent print tokens into logs or commit `.mintly-setup.json`.
The admin token is for the CLI/MCP process only.

## Troubleshooting

| Symptom | Fix |
|---|---|
| `Cloudflare auth not found` | `npx wrangler login`, or export `CLOUDFLARE_API_TOKEN` |
| `d1 create` says the database exists | re-run setup; it reuses `mintly`; or set the id in `wrangler.toml` |
| Dashboard says token rejected | use `STATS_TOKEN`, not `ADMIN_TOKEN`; run setup again if the token was rotated |
| `Too many requests` | reads are limited per isolate; wait a minute |
| No events appear | check the app key, the event grammar (lowercase identifiers), and the selected day range |
| Chart has no clock times | Mintly stores daily aggregates only, not per-event timestamps |
| `reached the Workers Free limit of 5 cron triggers` | setup redeploys without the retention cron; add a cron slot or prune manually |
| Port 8787 busy in preview | use the port printed by the script |
| Setup failed halfway | fix the error and re-run; D1 and tokens are reused |

More: [API](api.md), [self-hosting](self-hosting.md), [releasing](releasing.md).
