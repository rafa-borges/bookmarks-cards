# Bookmarks Cards

[![build-and-deploy](https://github.com/rafa-borges/bookmarks-cards/actions/workflows/build-and-deploy.yml/badge.svg)](https://github.com/rafa-borges/bookmarks-cards/actions/workflows/build-and-deploy.yml)

This is a React TypeScript Chrome extension (built with [WXT](https://wxt.dev/)) that renders bookmarks into cards on the New Tab page. You can see a [live demo](https://rafa-borges.github.io/bookmarks-cards/).

## TODO List

- Theme presets & customizable colors
- Live bookmark sync & instant search/filter

## Project commands

```bash
pnpm install
pnpm dev          # Launch Chrome with extension auto-loaded (WXT)
pnpm dev:demo     # Run standalone demo with sample data
pnpm build        # Build Chrome MV3 extension to .output/chrome-mv3
pnpm zip          # Package Chrome Web Store zip to .output/
pnpm build:demo   # Build standalone GitHub Pages demo to dist/
pnpm check        # Lint & format check (Biome)
pnpm typecheck    # TypeScript check
pnpm test:run     # Run Vitest unit & component tests
```

## Running the app

- As a standalone demo: `pnpm dev:demo` — sample data is used for displaying cards
- Inside Chrome via WXT dev server: `pnpm dev`
- Manually unpacked in Chrome: run `pnpm build` and [load `.output/chrome-mv3` unpacked](https://developer.chrome.com/docs/extensions/get-started/tutorial/hello-world#load-unpacked)

## Updating dependencies

```bash
pnpm update --interactive --latest
```
