# @darkmintis/mintly-cli

Agent-friendly CLI and MCP stdio server for [Mintly](../README.md) - privacy-first
anonymous analytics on Cloudflare Workers + D1.

- `--json` output and stable exit codes (`0` ok, `1` usage, `2` network/auth,
  `3` validation) so scripts and agents can drive it.
- Admin actions use `MINTLY_ADMIN_TOKEN`; read-only queries use
  `MINTLY_STATS_TOKEN`.
- Includes the MCP server: `mintly mcp`.

## Install / run

```bash
npx @darkmintis/mintly-cli help
```

Or install globally:

```bash
npm install -g @darkmintis/mintly-cli
mintly help
```

## Configure

```bash
export MINTLY_URL=https://mintly.you.workers.dev
export MINTLY_STATS_TOKEN=...   # read-only: stats, registry list, export
export MINTLY_ADMIN_TOKEN=...   # admin: app add, registry add
```

Flags override env: `--url`, `--token`, `--json`.

## Commands

```bash
mintly app add blink --name Blink --json
mintly app list
mintly registry add blink ui_click --dim1 home.upload_cta,home.scan_qr
mintly registry list blink
mintly stats --app blink --days 7 --group dim1 --json
mintly export blink --days 30 --out blink.csv
mintly mcp
```

## MCP server

Add Mintly to an MCP client (Claude Desktop, Cursor, etc.):

```json
{
  "mcpServers": {
    "mintly": {
      "command": "npx",
      "args": ["-y", "@darkmintis/mintly-cli", "mcp"],
      "env": {
        "MINTLY_URL": "https://mintly.you.workers.dev",
        "MINTLY_STATS_TOKEN": "read-only token",
        "MINTLY_ADMIN_TOKEN": "admin token"
      }
    }
  }
}
```

Tools: `mintly_list_apps`, `mintly_query_stats`, `mintly_add_app`,
`mintly_add_event`.

Never put `MINTLY_ADMIN_TOKEN` in client-side code; it is for the CLI/MCP
process only.

## License

MIT
