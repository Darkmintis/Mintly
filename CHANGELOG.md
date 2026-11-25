# Changelog

All notable changes to Mintly are documented here. The format follows
[Keep a Changelog](https://keepachangelog.com/en/1.1.0/) and the project uses
semantic versioning.

## [Unreleased]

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
