export type SearchIconPosition = 'left' | 'right';

export interface DynamicCardConfig {
  readonly enabled: boolean;
  readonly limit: number;
}

export interface ExtensionSettings {
  readonly recentlyClosed: DynamicCardConfig;
  readonly trendingContent: DynamicCardConfig;
  readonly searchPosition: SearchIconPosition;
}

export const EXTENSION_SETTINGS_STORAGE_KEY = 'bookmarks-cards-settings';

export const MIN_DYNAMIC_CARD_ITEMS = 1;
export const MAX_DYNAMIC_CARD_ITEMS = 25;

export const DEFAULT_EXTENSION_SETTINGS: ExtensionSettings = {
  recentlyClosed: {
    enabled: true,
    limit: 5,
  },
  trendingContent: {
    enabled: false,
    limit: 10,
  },
  searchPosition: 'right',
};

function sanitizeSearchPosition(raw: unknown): SearchIconPosition {
  return raw === 'left' || raw === 'right' ? raw : DEFAULT_EXTENSION_SETTINGS.searchPosition;
}

function sanitizeDynamicCardConfig(raw: unknown, fallback: DynamicCardConfig): DynamicCardConfig {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return { ...fallback };
  }

  const candidate = raw as Partial<Record<keyof DynamicCardConfig, unknown>>;
  const enabled = typeof candidate.enabled === 'boolean' ? candidate.enabled : fallback.enabled;

  const limit =
    typeof candidate.limit === 'number' && Number.isFinite(candidate.limit)
      ? Math.min(
          MAX_DYNAMIC_CARD_ITEMS,
          Math.max(MIN_DYNAMIC_CARD_ITEMS, Math.round(candidate.limit)),
        )
      : fallback.limit;

  return { enabled, limit };
}

export function sanitizeExtensionSettings(raw: unknown): ExtensionSettings {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {
      recentlyClosed: { ...DEFAULT_EXTENSION_SETTINGS.recentlyClosed },
      trendingContent: { ...DEFAULT_EXTENSION_SETTINGS.trendingContent },
      searchPosition: DEFAULT_EXTENSION_SETTINGS.searchPosition,
    };
  }

  const candidate = raw as Partial<Record<keyof ExtensionSettings, unknown>>;

  return {
    recentlyClosed: sanitizeDynamicCardConfig(
      candidate.recentlyClosed,
      DEFAULT_EXTENSION_SETTINGS.recentlyClosed,
    ),
    trendingContent: sanitizeDynamicCardConfig(
      candidate.trendingContent,
      DEFAULT_EXTENSION_SETTINGS.trendingContent,
    ),
    searchPosition: sanitizeSearchPosition(candidate.searchPosition),
  };
}
