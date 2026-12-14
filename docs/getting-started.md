# Bookmarks Cards

Google Chrome extension that turns your bookmarks into clean, scannable cards on the New Tab page.

## Layout & Navigation

- **Key Links:** Your first bookmarks folder is pinned horizontally across the top and highlighted for quick access.
- **Bookmark Cards & Tab Groups:** Remaining folders appear as cards with icons and titles. Click any bookmark to open it, or click a card's header to open all of its links together in a new Chrome tab group.
- **Switch to Open Tabs:** If a bookmark is already open in Chrome, hovering it displays a `↗` indicator—clicking jumps straight to that tab (preferring the current window) instead of opening a duplicate. Hold `Cmd`/`Ctrl` or middle-click to open a fresh tab anyway.
- **Nested Folders:** Subfolders appear as compact collapsed cards showing their link icons. Click any icon to open it directly, or click `➕` to expand the full list.
- **Recently Closed:** Displays your last 5 closed tabs for quick recovery.
- **Live Sync:** Changes made in Chrome's Bookmark Manager update automatically on open New Tab pages.

## Spaces

Organize archives or separate workspaces by wrapping any top-level Chrome bookmark folder name in brackets—for example, `[Archive]` or `[Work]`.

- Switch between `Main` and your spaces using the bottom-right footer switcher, `←`/`→` or `1`–`9` keys, or a horizontal two-finger trackpad swipe.
- **Key Links** stays pinned at the top across all spaces, and secondary spaces are excluded from Insights unused-bookmark cleanup.

## Auto Split View

_(Requires Chrome 155 or later)_

Automatically adapts Chrome's Split View tabs when moving between an external monitor and a smaller laptop screen:

- Open **Split View** in the bottom-left footer and turn on **Auto-unsplit below 1600 px**.
- When a browser window shrinks below `1600 px`, active Split View pairs are automatically un-split and saved as paused pairs for that session.
- When the window returns to a wider screen (`1640 px` or wider), paused pairs automatically re-split.
- Open the **Split View** popover anytime to see paused pairs and manually **Restore** or dismiss (`×`) individual pairs. Split views you create manually while already on a small screen are left untouched.

## Bookmark Insights

Open **Insights** in the bottom-left footer to discover frequently visited sites worth bookmarking and spot bookmarks you haven't visited in the last 90 days (with optional subtle dimming directly on cards).

- History access is optional, runs 100% locally in Chrome, and can be disabled anytime from inside the Insights panel.

## Appearance & Release Notes

- **Themes & Fonts:** Choose from 8 color themes and 4 font styles using the bottom-left appearance picker (synced automatically across Chrome).
- **What's New & Help:** Click the version number in the bottom-left footer to review recent highlights or open this guide (`ℹ️`).

---

This extension is built with TypeScript and Tailwind CSS as a learning playground while providing a useful view for those of us dealing with many bookmarks.

Feedback welcomed at [rafa.borges.apps@gmail.com](mailto:rafa.borges.apps@gmail.com)
