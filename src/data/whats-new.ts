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
}

export const WHATS_NEW_STORAGE_KEY = 'bookmarks-cards-last-seen-version';

/**
 * Curated recent notable releases (newest first). The first entry drives the
 * one-time top announcement bar; all entries appear in the footer popover.
 */
export const RECENT_WHATS_NEW: readonly WhatsNewRelease[] = [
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
  {
    version: '3.3.0',
    summary: 'Bookmark Insights — spot frequent links to save and unused bookmarks to clean up.',
    highlights: [
      'Suggests frequent links to bookmark and flags bookmarks unused for 90 days.',
      'Optional local-only history access, with subtle dimming on stale links.',
    ],
    action: {
      type: 'open-insights',
      label: 'Open Insights',
    },
  },
  {
    version: '3.2.1',
    summary: 'Themes & custom fonts — personalize colors and typography from the footer.',
    highlights: ['8 color themes and 4 font styles, synced automatically across Chrome.'],
    action: {
      type: 'open-theme-picker',
      label: 'Try themes',
    },
  },
];

export const LATEST_WHATS_NEW: WhatsNewRelease | null = RECENT_WHATS_NEW[0] ?? null;
