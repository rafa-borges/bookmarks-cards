# Bookmarks Cards — Project Rules

## Stack & Tooling Invariants

- **Package manager:** `pnpm` only (never introduce `package-lock.json` or `npm` commands).
- **Extension framework:** WXT (`srcDir: 'src'`) configured in `wxt.config.ts`. Do **not** create `public/manifest.json` — WXT generates the MV3 manifest from `wxt.config.ts` and `package.json`.
- **No unnecessary `web_accessible_resources`:** This extension only overrides `newtab` (no content scripts); never expose `_favicon/*` to `<all_urls>`.
- **Linting & formatting:** Biome (`pnpm check` / `pnpm check:fix`). Do not re-add ESLint or Prettier.
- **Testing:** Vitest + React Testing Library (`pnpm test:run`).
- **Git-tracked agent tooling:** `.agents/` and `skills-lock.json` are intentionally committed. Keep them excluded from `biome.json` and `tsconfig.json`, and do not suggest adding them to `.gitignore`.

## Dual-Build Contract (Extension + GitHub Pages Demo)

- `src/entrypoints/newtab/` is shared by both:
  - **Chrome MV3 extension:** `pnpm build` (`wxt build` → `.output/chrome-mv3/`)
  - **Standalone GitHub Pages demo:** `pnpm build:demo` (`vite build --config vite.demo.config.ts` → `dist/`, `base: './'`)
- Never introduce WXT-only runtime imports that break the standalone web demo. Always access browser APIs defensively via `getBrowserInstance()` so non-extension environments fall back cleanly to `src/data/sample-cards.ts`.

## Styling & Theming Guardrails

- Use **Tailwind CSS v4** (`@tailwindcss/vite`) and semantic CSS custom properties defined in `src/styles/theme.css` (`:root` + `@theme inline`).
- Reference semantic theme utilities (`bg-page-bg`, `bg-card-bg`, `bg-header-bg`, `border-card-border`, `bg-accent`, `text-accent`, `bg-highlight`, `text-highlight`, `text-card-text`, `text-text-inverse`, `text-text-muted`) instead of hardcoding hex colors in components so runtime theme switching works automatically.
- **Visual parity on refactors:** Preserve exact layout, spacing, and alignment when refactoring UI. Watch for `<button>` whitespace trimming / `text-align: center`, optical alignment of emoji toggles (`➕`/`➖`), and CSS `columns` clipping (floating overlays must render via `createPortal` to `document.body`).

## Verification Before Finishing Changes

Run and pass all checks:

1. `pnpm check` (Biome lint + format)
2. `pnpm typecheck` (`tsc --noEmit`)
3. `pnpm test:run` (Vitest)
4. `pnpm build` (WXT Chrome MV3 extension)
5. `pnpm build:demo` (GitHub Pages standalone demo)
6. **For any UI or Chrome extension runtime change:** verify live in Chrome via the `chrome-devtools_chrome-devtools` MCP server (see below).

## Live Verification in Chrome (DevTools MCP)

All UI and extension changes **must** be tested directly in Chrome using `chrome-devtools_chrome-devtools`:

- Load or reload `.output/chrome-mv3` via `install_extension` / `reload_extension`. Reloading resets any open `chrome://newtab` tab to `chrome://new-tab-page/`, so re-navigate to `chrome://newtab` (or open a `new_page`) and confirm it resolves to `chrome-extension://<id>/newtab.html`.
- Save temporary screenshots under `.output/screenshots/` (must be inside the workspace root; `.output/` is gitignored). For UI refactors, capture **before** and **after** screenshots (and use macOS `sips` crops for fine-grained alignment checks like header icons) and inspect them visually.
- Verify `0` console errors (`list_console_messages`), real bookmarks loaded, `0` broken `/_favicon/` images (`img.complete && img.naturalWidth > 0`), and wait a short tick (`~50ms`) after click/`Escape` events in `evaluate_script` so React commits before asserting DOM changes.
