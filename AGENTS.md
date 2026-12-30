# Bookmarks Cards — Project Rules

## Stack & Tooling Invariants

- **Package manager:** `pnpm` only (never introduce `package-lock.json` or `npm` commands).
- **Extension framework:** WXT (`srcDir: 'src'`) configured in `wxt.config.ts`. Do **not** create `public/manifest.json` — WXT generates the MV3 manifest from `wxt.config.ts` and `package.json`.
- **No unnecessary `web_accessible_resources`:** This extension only overrides `newtab` (no content scripts); never expose `_favicon/*` to `<all_urls>`.
- **Optional permissions & local-only data:** Declare sensitive APIs (such as `history`) under `optional_permissions` in `wxt.config.ts`, request them synchronously inside a direct user click (`chrome.permissions.request` with no `await` before it), provide a way to revoke them (`chrome.permissions.remove`), and keep all analysis 100% local.
- **Platform abstraction boundary:** Core components (`src/components/`), hooks (`src/hooks/`), types (`src/types/`), and core helpers (`src/helpers/`) must stay Chrome-free and access browser/data capabilities exclusively through `AppPlatform` (`src/platform/types.ts` via `PlatformProvider` / `usePlatform()`). Keep all `chrome.*` bindings isolated inside `src/platform/chrome/`, `src/helpers/browser-instance.ts`, `src/helpers/split-view*.ts`, and `src/entrypoints/background.ts`.
- **Local standalone runtime (no GitHub Pages deployment):** Use `pnpm dev:standalone` / `pnpm build:standalone` (`vite.standalone.config.ts` → `.output/standalone`, entry under `src/standalone/` using `src/platform/simulated/`) to test and demo the full app without Chrome APIs. Keep `src/standalone/` and `src/platform/simulated/` outside `src/entrypoints/` so WXT never bundles them into `.output/chrome-mv3`, and do not re-add `gh-pages` deployment.
- **Linting & formatting:** Biome (`pnpm check` / `pnpm check:fix`). Do not re-add ESLint or Prettier.
- **Testing:** Vitest + React Testing Library (`pnpm test:run`).
- **Git-tracked agent tooling:** `.agents/` and `skills-lock.json` are intentionally committed. Keep them excluded from `biome.json` and `tsconfig.json`, and do not suggest adding them to `.gitignore`.

## Styling & Theming Guardrails

- Use **Tailwind CSS v4** (`@tailwindcss/vite`) and semantic CSS custom properties defined in `src/styles/theme.css` (`:root` + `@theme inline`) for both color themes (`data-theme`) and font presets (`data-font`).
- **Fonts in MV3 + Tailwind v4:** Bundle fonts offline via `@fontsource-variable/*` (no external Google Fonts links). Keep `body` font/background/padding rules **unlayered** in `src/styles/theme.css` — rules inside `@layer base` lose to Chrome's injected unlayered `extension_styles` (`body { font-family: system-ui }`).
- Reference semantic theme utilities (`bg-page-bg`, `bg-card-bg`, `bg-header-bg`, `text-header-text`, `border-card-border`, `bg-accent`, `bg-highlight`, `text-key-text`, `text-card-text`, `text-text-muted`, `font-heading`, `font-body`) instead of hardcoding hex colors or font families in components so runtime switching works automatically.
- **Visual parity on refactors:** Preserve exact layout, spacing, and alignment when refactoring UI. Watch for `<button>` whitespace trimming / `text-align: center`, optical alignment of emoji toggles (`➕`/`➖`), and CSS `columns` clipping (floating overlays must render via `createPortal` to `document.body`).

## Product Conventions

- **Bookmark Insights URL canonicalization:** Keep date/view-routed web apps (e.g., Google Calendar, Gmail, Drive, Docs, Figma) canonicalized in `src/helpers/url-normalize.ts` so sub-views don't duplicate existing bookmarks as suggestions or trigger false "unused" flags.
- **Versioning (`YY.M.N`):** Use date-based versions in `package.json`: 2-digit year, non-zero-padded month (`1`–`12`, required by Chrome MV3 manifests), and a 0-based incremental counter within the month (e.g., `26.12.0`, `26.12.1`, `27.1.0`).
- **Release notes (`What's New`):** Keep `RECENT_WHATS_NEW` in `src/data/whats-new.ts` concise (short, scannable bullets) and retain closely-spaced recent releases in the footer popover; set `showBanner: true` on the newest entry only when a release should be announced in the top bar (remove it once the announcement is no longer needed).

## Verification Before Finishing Changes

Run and pass all checks:

1. `pnpm check` (Biome lint + format)
2. `pnpm typecheck` (`tsc --noEmit`)
3. `pnpm test:run` (Vitest)
4. `pnpm build` (WXT Chrome MV3 extension) and `pnpm build:standalone` (local standalone preview)
5. **For any UI or Chrome extension runtime change:** verify live in Chrome via the `chrome-devtools_chrome-devtools` MCP server (see below).

## Live Verification in Chrome (DevTools MCP)

All UI and extension changes **must** be tested directly in Chrome using `chrome-devtools_chrome-devtools` (Orca's embedded browser cannot load unpacked Chrome MV3 extensions):

- Load or reload `.output/chrome-mv3` via `install_extension` / `reload_extension`. Reloading resets any open `chrome://newtab` tab to `chrome://new-tab-page/`, so re-navigate to `chrome://newtab` (or open a `new_page`) and confirm it resolves to `chrome-extension://<id>/newtab.html`.
- Save temporary screenshots under `.output/screenshots/` (must be inside the workspace root; `.output/` is gitignored). For UI refactors, capture **before** and **after** screenshots (and use macOS `sips` crops for fine-grained alignment checks like header icons) and inspect them visually.
- Verify `0` console errors (`list_console_messages`), real bookmarks loaded, `0` broken `/_favicon/` images (`img.complete && img.naturalWidth > 0`), `document.fonts` loaded when changing typography, and wait a short tick (`~50ms`) after click/`Escape` events in `evaluate_script` so React commits before asserting DOM changes.
