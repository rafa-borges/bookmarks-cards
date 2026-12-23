# Bookmarks Cards

[![build-and-deploy](https://github.com/rafa-borges/bookmarks-cards/actions/workflows/build-and-deploy.yml/badge.svg)](https://github.com/rafa-borges/bookmarks-cards/actions/workflows/build-and-deploy.yml)

This is a React TypeScript Chrome MV3 extension (built with [WXT](https://wxt.dev/) and Tailwind CSS) that turns your Chrome bookmarks into scannable cards on the New Tab page—featuring Quick Bookmark Search, Spaces with per-space themes, configurable dynamic cards (Trending Content & Recently Closed), Switch to Open Tabs, local-only Bookmark Insights, Auto Split View, and customizable themes & fonts.

For a full walkthrough of all features and shortcuts, see the [Getting Started & Usage Guide](docs/getting-started.md).

## TODO List

- Persisted expand/collapse state for nested folders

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
pnpm check:fix             # Auto-fix lint & formatting issues (Biome)
pnpm typecheck             # TypeScript check
pnpm test                  # Run Vitest in watch mode
pnpm test:run              # Run Vitest unit & component tests once
```

For Chrome Web Store API v2 setup and release instructions (local CLI and manual GitHub Actions workflow), see [`docs/publishing.md`](docs/publishing.md).

## Running the extension

- Inside Chrome via WXT dev server: `pnpm dev`
- Manually unpacked in Chrome: run `pnpm build` and [load `.output/chrome-mv3` unpacked](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked)

## Updating dependencies

```bash
pnpm update --interactive --latest
```
