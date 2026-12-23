# Bookmarks Cards

Google Chrome extension that turns your bookmarks into clean, scannable cards on the New Tab page.

## Layout & Navigation

- **Key Links:** Your first bookmarks folder is pinned horizontally across the top and highlighted for quick access across all spaces.
- **Bookmark Cards & Tab Groups:** Remaining folders appear as cards with icons and titles. Click any bookmark to open it, or click a card's header to open all of its links together in a new Chrome tab group.
- **Switch to Open Tabs:** If a bookmark is already open in Chrome (including matching sub-views of web apps like Google Calendar, Gmail, Drive, Docs, Figma, and Workday), hovering it displays a `↗` indicator—clicking jumps straight to that tab (preferring the current window) instead of opening a duplicate. Works across Key Links, cards, collapsed previews, dynamic cards, and Quick Search. Hold `Cmd`/`Ctrl`, `Shift`, `Alt`, or middle-click to open a fresh tab anyway.
- **Nested Folders:** Subfolders appear as compact collapsed cards showing their link icons. Hover over the icon strip (or click it) to open a floating preview overlay of all links in that folder, or click `➕` / `➖` to expand or collapse the full list inline.
- **Live Sync:** Changes made in Chrome's Bookmark Manager—as well as open tabs, recently closed sessions, and recent history—update automatically on open New Tab pages.

## Quick Bookmark Search

- Click the search button next to **Key Links** (or press `/` or `⌘K` / `Ctrl+K`) to search bookmarks across all spaces by title, card/folder name, space name, or URL.
- Results show card and space badges plus a `↗` indicator when a link is already open in a tab.
- Use `↑`/`↓` to navigate, `Enter` to open (or switch to the open tab), `⌘`/`Ctrl` + `Enter` to open in a new tab, and `Esc` to close.
- Move the search button to the **Left** or **Right** of **Key Links** under **Settings → Appearance → Search icon**.

## Dynamic Cards

Configure optional dynamic cards on your `Main` space under **Settings → Cards** (synced automatically across Chrome):

- **Trending Content:** Opt-in card (placed first after Key Links) displaying your most-visited links over a rolling 10-day window with visit counts, automatically excluding Key Links and auth/search noise. Configurable from `1` to `25` items (default `10`). Uses Chrome's optional local-only history access (shared with Insights) and can be revoked anytime.
- **Recently Closed:** Displays recently closed tabs for quick recovery (enabled by default with `5` items; toggle on/off or adjust from `1` to `25` items). Tabs matching a saved bookmark display that bookmark's title and icon.

## Spaces

Organize archives or separate workspaces by wrapping any top-level Chrome bookmark folder name in brackets—for example, `[Archive]` or `[Work]`.

- Switch between `Main` and your spaces using the bottom-right footer switcher, `←`/`→` or `1`–`9` keys, or a horizontal two-finger trackpad swipe.
- **Per-Space Themes:** While viewing a secondary space, open **Settings → Appearance** (`Colors · <Space>`) to choose an independent color theme for that space (spaces without a custom theme inherit `Main`'s theme).
- **Key Links** stays pinned at the top across all spaces. Bookmarks in secondary spaces are excluded from Insights unused-bookmark cleanup, while still being recognized so they aren't re-suggested as new bookmarks.

## Auto Split View

_(Requires Chrome 155 or later)_

Automatically adapts Chrome's Split View tabs when moving between an external monitor and a smaller laptop screen:

- Open **Settings → Split View** in the bottom-left footer and turn on **Auto-unsplit below 1600 px**.
- When a browser window shrinks below `1600 px`, active Split View pairs are automatically un-split and saved as paused pairs for that session.
- When the window returns to a wider screen (`1640 px` or wider), paused pairs that are still adjacent in the same window and tab group automatically re-split.
- Open **Settings → Split View** anytime (a badge shows how many pairs are paused in the current window) to manually **Restore** or dismiss (`×`) individual pairs. Split views you create manually while already on a small screen are left untouched.

## Bookmark Insights

Open **Insights** in the bottom-left footer to review two local-only views (a badge on the button shows the total suggestion count once enabled):

- **Suggested to Add:** Frequently visited, unbookmarked sites (5+ visits in the last 60 days, up to 25 suggestions) with a folder selector to **Add** directly as a bookmark or dismiss (`✕`).
- **Unused in 90d:** Bookmarks on `Main` older than 30 days with 0 visits in the last 90 days—choose **Keep**, **Remove** (with one-click **Undo**), or toggle **Dim unused on cards** in the modal header for subtle fading directly on cards and Key Links.
- History access is optional, runs 100% locally in Chrome, is shared with **Trending Content**, and can be disabled anytime from inside **Insights** or **Settings → Cards**.

## Settings, Appearance & Release Notes

- **Settings → Appearance:** Choose from 8 color themes (`Glovo`, `Red Light`, `Blue Dark`, `Orchid`, `Sunset`, `Graphite`, `Nord`, `Paper`), 4 bundled offline font styles (`Montserrat`, `Inter`, `System`, `JetBrains Mono`), and **Search icon** placement (**Left** or **Right**)—all synced automatically across Chrome.
- **What's New & Help:** A one-time dismissible banner highlights major updates at the top of the page. Click the version number in the bottom-left footer anytime to review recent highlights or open this guide (`ℹ️`).

---

This extension is built with TypeScript and Tailwind CSS as a learning playground while providing a useful view for those of us dealing with many bookmarks.

Feedback welcomed at [rafa.borges.apps@gmail.com](mailto:rafa.borges.apps@gmail.com)
