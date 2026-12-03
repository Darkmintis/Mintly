# Changelog

All notable changes to Mintly are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
semantic versioning.

## [Unreleased]

### Added

- Ingest shield: pre-auth per-IP limit (600/min), per-app key limit
  (240/min/key+IP), per-app ceiling (6000/min), and a 60s hashed app-key cache
  so ingest does not read D1 per event.
- Daily retention cron (`RETENTION_DAYS`, default 400) with CSV export guidance.
- CLI/MCP/SDK tests and a tag-driven npm release workflow.
- Setup reuses an existing D1 database and saved tokens, detects wrangler login,
  and supports `--help`, `--dry-run`, `--skip-deploy` and `--rotate-tokens`.
- Setup falls back to a cron-less deploy when the Cloudflare account is at the
  free 5-cron limit, so the Worker/dashboard still install successfully.
- `docs/getting-started.md`, `llms.txt`, and a complete `AGENTS.md` for humans
  and coding agents.
- Dashboard daily chart now shows date labels, counts, tooltips, total/average/
  peak and a collapsible daily data table.

### Changed

- `GET /v1/stats` aggregates daily/event/dim totals in SQL (`GROUP BY`) instead
  of loading every counter row into the Worker.
- README positioning: who it is for (and not for) plus a comparison table.
- Dashboard default app is stored separately from the header selection; changing
  the header app no longer overwrites the default.
- Dashboard mobile layout: visible button bars, right-aligned sign-out, tighter
  padding and scrollable tables/charts.
- Replaced em/en dashes with hyphens across the UI and docs.

## [0.1.0] - 2026-11-25

### Added

- Cloudflare Worker + D1 backend: `POST /v1/event`, `GET /v1/stats`,
  apps/registry/CSV export, health endpoint.
- Same-origin dashboard (strict CSP) with overview, registry and settings.
- Agent-first CLI (`--json`, stable exit codes), MCP stdio server and
  one-command `setup` script.
- Optional zero-dependency JS SDK (`@darkmintis/mintly`) with types, batching
  and local-day bucketing.
- Flutter, React Native and web examples; local preview with seeded demo apps.
- Docs: README, AGENTS.md, API reference, self-hosting, security, contributing.
