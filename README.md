# Bookmarks Cards

[![build-and-deploy](https://github.com/rafa-borges/bookmarks-cards/actions/workflows/build-and-deploy.yml/badge.svg)](https://github.com/rafa-borges/bookmarks-cards/actions/workflows/build-and-deploy.yml)

This is a React TypeScript Chrome MV3 extension (built with [WXT](https://wxt.dev/)) that renders bookmarks and recently closed tabs into cards on the New Tab page, with customizable color themes and font styles.

## TODO List

- Persisted expand/collapse state for nested folders
- Instant keyboard search/filter

## Project commands

```bash
pnpm install
pnpm dev                   # Launch Chrome with extension auto-loaded (WXT)
pnpm build                 # Build Chrome MV3 extension to .output/chrome-mv3
pnpm zip                   # Package Chrome Web Store zip to .output/
pnpm publish:chrome        # Verify, zip, and submit to Chrome Web Store (API v2)
pnpm publish:chrome:init   # Interactive setup for .env.submit credentials
pnpm publish:chrome:status # Check current Chrome Web Store review/publish status
pnpm check                 # Lint & format check (Biome)
pnpm typecheck             # TypeScript check
pnpm test:run              # Run Vitest unit & component tests
```

For Chrome Web Store API v2 setup and release instructions (local CLI and manual GitHub Actions workflow), see [`docs/publishing.md`](docs/publishing.md).

## Running the extension

- Inside Chrome via WXT dev server: `pnpm dev`
- Manually unpacked in Chrome: run `pnpm build` and [load `.output/chrome-mv3` unpacked](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked)

## Updating dependencies

```bash
pnpm update --interactive --latest
```
