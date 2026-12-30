export type WhatsNewAction =
  | {
      readonly type: 'open-theme-picker';
      readonly label: string;
    }
  | {
      readonly type: 'open-insights';
      readonly label: string;
    }
  | {
      readonly type: 'external-link';
      readonly label: string;
      readonly url: string;
    };

export interface WhatsNewRelease {
  readonly version: string;
  readonly summary: string;
  readonly highlights: readonly string[];
  readonly action?: WhatsNewAction;
  /** Set to true on the newest release to display the one-time top announcement banner. */
  readonly showBanner?: boolean;
}

export const WHATS_NEW_STORAGE_KEY = 'bookmarks-cards-last-seen-version';

/**
 * Curated recent notable releases (newest first). All entries appear in the
 * footer version popover; set `showBanner: true` on the newest entry when a
 * release should also be announced in the one-time top banner.
 */
export const RECENT_WHATS_NEW: readonly WhatsNewRelease[] = [
  {
    version: '26.12.1',
    summary:
      'Quick Search, per-space themes & dynamic cards — find bookmarks faster and tailor each Space.',
    highlights: [
      'Quick Bookmark Search in the top-right header (/ or ⌘K / Ctrl+K) across all Spaces & cards.',
      'Unified Settings panel with per-space custom themes (Colors · <Space>) and one-click reset.',
      'Configurable dynamic cards: toggle & size Recently Closed and opt in to 10-day rolling Trending Content (100% local).',
    ],
    action: {
      type: 'open-theme-picker',
      label: 'Open Settings',
    },
  },
  {
    version: '26.12.0',
    summary:
      'Spaces & Auto Split View — organize workspaces with [Folder] names and auto-unsplit tabs on small screens.',
    highlights: [
      'Wrap any top-level bookmark folder name in brackets (e.g. [Archive]) to turn it into a Space.',
      'Switch spaces from the footer switcher, with ←/→ or 1–9 keys, or a two-finger swipe.',
      'Auto Split View: optionally un-split views below 1600 px and restore them on wider screens.',
    ],
    action: {
      type: 'external-link',
      label: 'How it works',
      url: 'https://github.com/rafa-borges/bookmarks-cards/blob/master/docs/getting-started.md',
    },
  },
];

export const LATEST_WHATS_NEW: WhatsNewRelease | null = RECENT_WHATS_NEW[0]?.showBanner
  ? RECENT_WHATS_NEW[0]
  : null;
