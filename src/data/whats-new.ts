export type WhatsNewAction =
  | {
      readonly type: 'open-theme-picker';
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
 * Curated latest notable release. Update this only when shipping user-facing
 * functionality worth announcing; patch and maintenance releases stay silent.
 * Set to `null` to disable the announcement bar and popover.
 */
export const LATEST_WHATS_NEW: WhatsNewRelease | null = {
  version: '3.2.1',
  summary: 'Themes & custom fonts — personalize colors and typography from the footer.',
  highlights: [
    '8 color themes: Glovo, Blue Light, Blue Dark, Orchid, Sunset, Graphite, Nord, and Paper.',
    '4 typography presets: Montserrat, Inter, System, and JetBrains Mono.',
    'Appearance settings sync automatically across your Chrome devices.',
  ],
  action: {
    type: 'open-theme-picker',
    label: 'Try themes',
  },
};
