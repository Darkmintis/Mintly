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

### Changed

- `GET /v1/stats` aggregates daily/event/dim totals in SQL (`GROUP BY`) instead
  of loading every counter row into the Worker.
- README positioning: who it is for (and not for) plus a comparison table.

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
