export const THEME_IDS = [
  'glovo',
  'blue-light',
  'blue-dark',
  'orchid',
  'sunset',
  'graphite',
  'nord',
  'paper',
] as const;

export type ThemeId = (typeof THEME_IDS)[number];

export interface ThemeDefinition {
  readonly id: ThemeId;
  readonly name: string;
  readonly swatches: readonly [string, string, string];
}

export const DEFAULT_THEME_ID: ThemeId = 'glovo';
export const THEME_STORAGE_KEY = 'bookmarks-cards-theme';
export const SPACE_THEMES_STORAGE_KEY = 'bookmarks-cards-space-themes';
export type SpaceThemeMap = Readonly<Record<string, ThemeId>>;

const FORBIDDEN_SPACE_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

export const THEMES: readonly ThemeDefinition[] = [
  { id: 'glovo', name: 'Glovo', swatches: ['#363636', '#00a082', '#ffc244'] },
  { id: 'blue-light', name: 'Blue Light', swatches: ['#ffffff', '#007fc8', '#eaf3fa'] },
  { id: 'blue-dark', name: 'Blue Dark', swatches: ['#132238', '#007fc8', '#38bdf8'] },
  { id: 'orchid', name: 'Orchid', swatches: ['#282036', '#a855f7', '#f472b6'] },
  { id: 'sunset', name: 'Sunset', swatches: ['#332b24', '#f97316', '#fbbf24'] },
  { id: 'graphite', name: 'Graphite', swatches: ['#1e1e1e', '#737373', '#e5e5e5'] },
  { id: 'nord', name: 'Nord', swatches: ['#3b4252', '#88c0d0', '#ebcb8b'] },
  { id: 'paper', name: 'Paper', swatches: ['#ffffff', '#292524', '#e7e5e4'] },
];

export function isThemeId(value: unknown): value is ThemeId {
  return typeof value === 'string' && (THEME_IDS as readonly string[]).includes(value);
}

export function getSpaceThemeKey(spaceName: string): string {
  return spaceName.trim().toLowerCase();
}

export function sanitizeSpaceThemes(raw: unknown): Record<string, ThemeId> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const sanitized: Record<string, ThemeId> = {};
  for (const [rawKey, value] of Object.entries(raw)) {
    const normalizedKey = getSpaceThemeKey(rawKey);
    if (!normalizedKey || FORBIDDEN_SPACE_KEYS.has(normalizedKey) || !isThemeId(value)) {
      continue;
    }
    sanitized[normalizedKey] = value;
  }
  return sanitized;
}

export function applyThemeToDocument(themeId: ThemeId): void {
  if (typeof document === 'undefined') {
    return;
  }
  document.documentElement.dataset.theme = themeId;
}
