# AGENTS.md - working on Mintly

This file is for coding agents (and humans acting like one). Read it before
changing the repository. It describes the system, the invariants, the API, the
commands, and the workflows you are expected to follow.

Canonical links: [README](README.md), [llms.txt](llms.txt),
[getting started](docs/getting-started.md), [API](docs/api.md),
[self-hosting](docs/self-hosting.md), [releasing](docs/releasing.md).

## What Mintly is

Privacy-first, anonymous product analytics that a user self-hosts on
**Cloudflare Workers + D1**. One deployment = one Worker + one D1 database +
many apps. It counts events (`app, day, event, dim1, dim2, count`) and renders a
small same-origin dashboard. There are no accounts, no cookies, no third-party
services, and no telemetry.

**Not** a session/funnel/retention/replay tool. Those need identities, and
Mintly will not add them. The data model is daily aggregate counters only; there
are no timestamps, IPs, user agents, URLs, or free-form properties.

## Architecture

```text
project (web/app/server)
  POST /v1/event  X-App-Key
        |
        v
Cloudflare Worker (src/index.js)
  - validates + authenticates
  - assigns the local calendar day
  - increments one events_daily row in D1
        |
        v
D1: apps / registry / events_daily

dashboard (same origin, static assets from src/dashboard/*)
  GET /v1/stats  Bearer STATS_TOKEN
        |
        v
  three SQL GROUP BY queries -> src/aggregate.js -> JSON -> dashboard
```

Ingest is write-only and idempotent per `(app, day, event, dim1, dim2)` via
`INSERT ... ON CONFLICT DO UPDATE count = count + excluded.count`.

## Repo map

| path | purpose |
|---|---|
| `src/index.js` | router; `/v1/*`, `/health`, dashboard + assets, scheduled cleanup |
| `src/routes/events.js` | public ingest `POST /v1/event` |
| `src/routes/stats.js` | read API: apps, registry, stats, CSV export |
| `src/routes/admin.js` | admin API: create app, edit registry |
| `src/db.js` | every SQL statement |
| `src/validate.js` | input grammars and validation |
| `src/auth.js` | token scopes, app-key hashing/cache, constant-time compare |
| `src/aggregate.js` | pure grouped rows -> dashboard payload |
| `src/ratelimit.js` | per-isolate ingest/read limiters |
| `src/cleanup.js` | retention cron (`RETENTION_DAYS`, default 400) |
| `src/dashboard/*.js` | dashboard HTML/CSS/JS as string modules |
| `cli/mintly.mjs` | agent-friendly CLI (`--json`, stable exit codes) |
| `cli/mcp-server.mjs` | MCP stdio tools (shipped in the CLI package) |
| `cli/package.json` | `@darkmintis/mintly-cli` (bin + MCP) |
| `sdk/js/` | zero-dependency JS SDK, `@darkmintis/mintly` |
| `server.json` | MCP registry manifest |
| `scripts/setup.mjs` | one-command deploy (`--dry-run`, `--help`, `--rotate-tokens`) |
| `scripts/preview.mjs` | local dashboard with seeded demo data (in-memory D1) |
| `migrations/` | D1 schema; never edit an applied migration |
| `examples/` | Flutter, React Native, web helpers |
| `tests/` | `node --test`; fake D1 in `tests/helpers/fake-d1.js` |
| `docs/` | API, getting started, self-hosting, releasing |
| `llms.txt` | compact machine-readable project map for agents |

## Golden rules (do not break)

1. **No runtime dependencies.** Only platform APIs: Node >= 20 for CLI/tests,
   workerd/Web APIs for the Worker. Do not add npm packages to the Worker, CLI,
   SDK, or dashboard.
2. **No personal data.** Never add IPs, user agents, cookies, user/device IDs,
   free-form properties, file names, referrers, or URLs to events. Event grammar
   is lowercase identifiers only.
3. **SQL only in `src/db.js`.** Handlers never build SQL.
4. **Validation only in `src/validate.js`.** Every API input passes through it.
5. **Responses via `src/http.js`.** Keeps headers and error shapes consistent.
6. **Dashboard is static and same-origin.** No CDNs, fonts, third-party JS, or
   inline `style=`/`onclick=` attributes (the CSP forbids them). Bar widths and
   chart attributes are set through JS/DOM APIs.
7. **Secrets never enter the repo.** `STATS_TOKEN`/`ADMIN_TOKEN` are Worker
   secrets; app keys are stored hashed; `.dev.vars` and `.mintly-setup.json` are
   gitignored. Never print tokens into commits, logs or issue comments.
8. **The root package is private.** Only `sdk/js` and `cli` are published. Do
   not rename `mintly-worker` back to `mintly` or add a root `bin`.

## Commands

```bash
node --test "tests/**/*.test.js"                 # tests (no install, no network)
node --test --experimental-test-coverage \
  --test-coverage-lines=85 --test-coverage-branches=70 \
  --test-coverage-functions=80 "tests/**/*.test.js"

npm run preview               # local dashboard: http://127.0.0.1:8787/dashboard
npm run dev                   # wrangler dev (needs .dev.vars)
npm run setup                 # deploy Worker + D1 (auth via wrangler login or token)
npm run setup -- --dry-run    # print the plan, change nothing
npm run setup -- --help       # setup options
npm run deploy                # wrangler deploy (after setup)

node cli/mintly.mjs help
node cli/mintly.mjs app add myapp --json
node cli/mintly.mjs registry add myapp ui_click --dim1 home.cta
node cli/mintly.mjs stats --app myapp --days 7 --group dim1 --json
node cli/mcp-server.mjs       # MCP stdio server
```

## Environment and scopes

| variable | scope | used by |
|---|---|---|
| `MINTLY_URL` | deployment origin | CLI, MCP, SDK, dashboard API |
| `MINTLY_STATS_TOKEN` | read-only | CLI stats/export, dashboard login |
| `MINTLY_ADMIN_TOKEN` | admin | CLI app/registry writes, MCP writes |
| `CLOUDFLARE_API_TOKEN` | deploy | `scripts/setup.mjs` (optional if wrangler login) |
| `CLOUDFLARE_ACCOUNT_ID` | deploy | optional, multi-account |

CLI exit codes: `0` ok, `1` usage, `2` network/auth, `3` validation.

The public ingest key (`mk_...`) is safe in client code. `STATS_TOKEN` is
read-only and belongs in a server-side dashboard session. `ADMIN_TOKEN` is for
CLI/MCP only and must never reach a browser or mobile app.

## API surface

| method/path | auth | purpose |
|---|---|---|
| `POST /v1/event` | `X-App-Key` | count one event (daily aggregate) |
| `GET /v1/apps` | stats/admin | list apps |
| `GET /v1/registry?app=` | stats/admin | declared events/dims |
| `GET /v1/stats?days=&app=&tz=` | stats/admin | dashboard payload |
| `GET /v1/export.csv?days=&app=` | stats/admin | raw counter CSV |
| `POST /v1/apps` | admin | create app (returns key once) |
| `POST /v1/registry` | admin | declare event/dim allowlists |
| `GET /health` | public | version + registry enforcement |

Details and error codes: [docs/api.md](docs/api.md). The stats endpoint uses
three `GROUP BY` queries (daily/event/dim totals); CSV export keeps raw rows.

## Data model

```sql
apps(app, name, key_hash, created_at)
registry(app, event, dim1_allow, dim2_allow)
events_daily(app, day, event, dim1, dim2, count, PRIMARY KEY(app, day, event, dim1, dim2))
```

- `day` is the sender's local calendar date (`YYYY-MM-DD`), assigned by the
  Worker from `X-Mintly-Tz` (minutes east positive). The offset is not stored.
- Event/dim grammar: lowercase identifiers such as `ui_click` and
  `home.cta`. Free text is rejected.
- Retention: a daily cron deletes rows older than `RETENTION_DAYS` (30-3650,
  default 400). Export CSV before that if history matters.

## Dashboard behavior

- Overview: totals, daily chart (dates, counts, tooltips, daily data table), top
  buttons, event breakdown.
- The chart shows **daily counts**, not clock times; do not add hourly claims.
- **Settings -> Default app** is persisted separately from the header selector.
  Changing the header app must not overwrite the default; reopening the
  dashboard uses the saved default.
- Registry tab is read-only; edits go through the CLI.
- Everything is same-origin; no external requests.

## Workflows

### Self-host

1. `npx wrangler login` (or export `CLOUDFLARE_API_TOKEN`).
2. `npm run setup`; it reuses D1/tokens when possible.
3. Open the dashboard, paste the stats token.
4. Create an app with the CLI, copy its key.

Manual fallback and troubleshooting: [docs/getting-started.md](docs/getting-started.md).

### Instrument an app

1. Confirm `MINTLY_URL` and `MINTLY_ADMIN_TOKEN`.
2. `node cli/mintly.mjs app add myapp --json`; capture the key without committing it.
3. Declare events/dims:
   ```bash
   node cli/mintly.mjs registry add myapp ui_click --dim1 home.cta,home.pricing
   node cli/mintly.mjs registry add myapp app_open
   ```
4. Add tracking calls using `sdk/js`, `examples/flutter`, `examples/react-native`,
   or raw HTTP. Configure URL + app key through build-time env, not hard-coded
   secrets.
5. Verify:
   ```bash
   node cli/mintly.mjs stats --app myapp --days 1 --group dim1 --json
   ```

### Answer an analytics question

Use `stats --json` and compute from the payload:

- Which button wins? group by `dim1` where `event === "ui_click"`.
- Click-through proxy: `ui_click / screen_view` (counts only, no sessions).
- Day buckets are local-calendar buckets; the dashboard sends the viewer's `tz`.
- Forgotten labels appear in each app's `unregistered` array.

### Change the API or schema

1. Schema: add a new file under `migrations/`; never edit `0001_init.sql`.
2. SQL: add functions in `src/db.js`; update `tests/helpers/fake-d1.js` for the
   new statements.
3. Validation: add grammar/limits in `src/validate.js`.
4. Route: wire it in `src/index.js` behind the correct scope (`stats` for reads,
   `admin` for writes, app key for ingest).
5. Tests: extend `tests/api.test.js` (integration through `worker.fetch`).
6. Docs: update `docs/api.md` and `README.md` if the public surface changed.

### Release

Both published packages are versioned together. See
[docs/releasing.md](docs/releasing.md). A `v*` tag runs
`.github/workflows/release.yml`; manual dry-run is the default workflow_dispatch
mode. The root `mintly-worker` package is never published.

## Testing and definition of done

- `node --test "tests/**/*.test.js"` passes (currently 52 tests).
- Coverage stays above the CI gate: 85% lines, 70% branches, 80% functions.
- No new dependencies; no PII fields; no inline scripts/styles in dashboard HTML.
- New dashboard behavior is checked in `npm run preview` (desktop and mobile).
- Public API/schema changes are documented and have tests.
- Secrets are not written to tracked files; `.mintly-setup.json` stays ignored.

## Known limitations

- Cloudflare-only (Workers + D1); no Docker/Postgres backend.
- Daily aggregates only: no hourly buckets, sessions, funnels or per-user data.
- Rate limits are per-isolate, in-memory; use Cloudflare WAF rules for serious
  abuse protection. App keys are cached for 60s, so deletion/rotation takes up
  to a minute.
- Cloudflare Free allows 5 cron triggers per account. Setup falls back to a
  deploy without the retention cron when the account is full; prune manually or
  re-add `[triggers]` when a slot is free.
- Published packages: `@darkmintis/mintly@0.1.0` and
  `@darkmintis/mintly-cli@0.1.0`; publish new versions through the tag workflow.
- MCP is a hand-written stdio JSON-RPC loop (no official SDK) and is tested
  directly; the manifest is `server.json`.

## Safety notes for agents

- Never print `STATS_TOKEN`, `ADMIN_TOKEN`, app keys, or `.mintly-setup.json`
  contents into logs, commits, or shared output.
- Never `git push`, publish to npm, deploy, or rotate secrets unless the human
  explicitly asked.
- Do not widen scopes: dashboards get `STATS_TOKEN` only; MCP/CLI admin actions
  use `ADMIN_TOKEN`.
- Do not invent dimensions such as emails, user ids, or free text; the server
  rejects them.
