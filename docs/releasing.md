# Releasing

Both npm packages are versioned together and published by
`.github/workflows/release.yml` when a `v*` tag is pushed.

## One-time setup

- Create an npm granular token with **publish** access to the `@darkmintis`
  scope (not “All packages”, no organization permissions) and add it as the
  `NPM_TOKEN` repository secret.
- Confirm both package names are available:
  - `@darkmintis/mintly` (`sdk/js`)
  - `@darkmintis/mintly-cli` (`cli`)
- Never run `npm publish` from the repo root; it is the private
  `mintly-worker` project and its name collides with an unrelated npm package.

## Checklist

1. `node --test "tests/**/*.test.js"` passes (CI does this too).
2. Bump the version in **both** `sdk/js/package.json` and `cli/package.json`.
3. Update `CHANGELOG.md` and the matching `version` in `src/index.js` / docs.
4. Commit, then tag and push:

   ```bash
   git tag v0.1.0
   git push origin v0.1.0
   ```

5. Check the Release workflow; verify with `npm view @darkmintis/mintly version`
   and `npx @darkmintis/mintly-cli help`.

## Dry run

Preferred: GitHub → **Actions → Release → Run workflow**, leaving `publish`
unchecked. It authenticates, checks versions and runs `npm publish --dry-run`
for both packages without uploading.

Offline:

```bash
cd sdk/js && npm pack --dry-run
cd ../../cli && npm pack --dry-run
```

`npm publish --dry-run` also validates metadata without uploading.

## After the first publish: Trusted Publishing

Once each package exists on npm:

1. npm → package → **Settings → Trusted publishing** → add GitHub:
   - organization/user: `Darkmintis`
   - repository: `Mintly`
   - workflow: `release.yml`
   - environment: leave blank (the release job does not declare one)
2. Remove `NODE_AUTH_TOKEN` from `.github/workflows/release.yml`; the job
   already has `id-token: write`.
3. Delete the `NPM_TOKEN` secret and revoke the granular token.

npm is also deprecating 2FA-bypass tokens for direct publishing, so moving to
Trusted Publishing is the long-term path.

This gives provenance without a long-lived npm token.

## MCP registry

`server.json` is the MCP registry manifest for
`io.github.Darkmintis/mintly`; it points at `@darkmintis/mintly-cli` with the
`mcp` argument. Publish it with the official `mcp-publisher` tool after the npm
packages are live (the registry rejects manifests whose package version does not
exist).
