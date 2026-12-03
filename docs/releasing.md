# Releasing

Both npm packages are versioned together and published by
`.github/workflows/release.yml` when a `v*` tag is pushed.

## One-time setup

- Create an npm automation token with publish access to `@darkmintis`, add it
  as the `NPM_TOKEN` repository secret.
- Confirm both package names are available:
  - `@darkmintis/mintly` (`sdk/js`)
  - `@darkmintis/mintly-cli` (`cli`)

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

## Dry run locally

```bash
cd sdk/js && npm pack --dry-run
cd ../../cli && npm pack --dry-run
```

`npm publish --dry-run` also validates metadata without uploading.
