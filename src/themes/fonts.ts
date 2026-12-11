export const FONT_IDS = ['montserrat', 'inter', 'system', 'mono'] as const;

export type FontId = (typeof FONT_IDS)[number];

export interface FontDefinition {
  readonly id: FontId;
  readonly name: string;
  readonly previewFamily: string;
}

export const DEFAULT_FONT_ID: FontId = 'montserrat';
export const FONT_STORAGE_KEY = 'bookmarks-cards-font';

export const FONTS: readonly FontDefinition[] = [
  {
    id: 'montserrat',
    name: 'Montserrat',
    previewFamily: '"Montserrat Variable", sans-serif',
  },
  {
    id: 'inter',
    name: 'Inter',
    previewFamily: '"Inter Variable", sans-serif',
  },
  {
    id: 'system',
    name: 'System',
    previewFamily: 'system-ui, -apple-system, sans-serif',
  },
  {
    id: 'mono',
    name: 'JetBrains Mono',
    previewFamily: '"JetBrains Mono Variable", ui-monospace, monospace',
  },
];

export function isFontId(value: unknown): value is FontId {
  return typeof value === 'string' && (FONT_IDS as readonly string[]).includes(value);
}

export function applyFontToDocument(fontId: FontId): void {
  if (typeof document === 'undefined') {
    return;
  }
  document.documentElement.dataset.font = fontId;
}
