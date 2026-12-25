import type { PausedSplitPairRecord, SplitViewSettingsRecord } from '../platform/types.ts';

export const SPLIT_VIEW_SETTINGS_KEY = 'bookmarks-cards-split-view-settings';
export const SPLIT_VIEW_SESSION_KEY = 'bookmarks-cards-split-view-session';

export const SPLIT_VIEW_ID_NONE = -1;
export const SPLIT_VIEW_THRESHOLD_PX = 1600;
export const SPLIT_VIEW_HYSTERESIS_PX = 40;

export type SplitViewSettings = SplitViewSettingsRecord;

export const DEFAULT_SPLIT_VIEW_SETTINGS: SplitViewSettings = {
  enabled: false,
};

export type WindowSizeBucket = 'compact' | 'wide';

export type PausedSplitPair = PausedSplitPairRecord;

export interface SplitViewSessionState {
  windowBuckets: Record<string, WindowSizeBucket>;
  pausedPairs: PausedSplitPair[];
}

export const EMPTY_SPLIT_VIEW_SESSION: SplitViewSessionState = {
  windowBuckets: {},
  pausedPairs: [],
};

export const SPLIT_VIEW_MESSAGE_TYPE = 'bookmarks-cards:split-view';

export type SplitViewRuntimeMessage =
  | {
      readonly type: typeof SPLIT_VIEW_MESSAGE_TYPE;
      readonly action: 'restore-pair';
      readonly windowId: number;
      readonly pairId: string;
    }
  | {
      readonly type: typeof SPLIT_VIEW_MESSAGE_TYPE;
      readonly action: 'dismiss-pair';
      readonly pairId: string;
    };

export interface SplitViewRuntimeResponse {
  readonly ok: boolean;
  readonly restored?: boolean;
}

export function isSplitViewRuntimeMessage(raw: unknown): raw is SplitViewRuntimeMessage {
  if (!raw || typeof raw !== 'object') {
    return false;
  }
  const candidate = raw as Record<string, unknown>;
  if (candidate.type !== SPLIT_VIEW_MESSAGE_TYPE) {
    return false;
  }
  if (candidate.action === 'restore-pair') {
    return typeof candidate.windowId === 'number' && typeof candidate.pairId === 'string';
  }
  if (candidate.action === 'dismiss-pair') {
    return typeof candidate.pairId === 'string';
  }
  return false;
}

export function sanitizeSplitViewSettings(raw: unknown): SplitViewSettings {
  if (!raw || typeof raw !== 'object') {
    return { ...DEFAULT_SPLIT_VIEW_SETTINGS };
  }
  const record = raw as Partial<Record<keyof SplitViewSettings, unknown>>;
  return {
    enabled:
      typeof record.enabled === 'boolean' ? record.enabled : DEFAULT_SPLIT_VIEW_SETTINGS.enabled,
  };
}

function isPausedSplitPair(raw: unknown): raw is PausedSplitPair {
  if (!raw || typeof raw !== 'object') {
    return false;
  }
  const candidate = raw as Partial<PausedSplitPair>;
  return (
    typeof candidate.id === 'string' &&
    typeof candidate.windowId === 'number' &&
    typeof candidate.leftTabId === 'number' &&
    typeof candidate.rightTabId === 'number' &&
    typeof candidate.leftTitle === 'string' &&
    typeof candidate.rightTitle === 'string' &&
    typeof candidate.pausedAt === 'number'
  );
}

export function sanitizeSplitViewSession(raw: unknown): SplitViewSessionState {
  if (!raw || typeof raw !== 'object') {
    return { windowBuckets: {}, pausedPairs: [] };
  }
  const candidate = raw as Partial<SplitViewSessionState>;
  const windowBuckets: Record<string, WindowSizeBucket> = {};
  if (candidate.windowBuckets && typeof candidate.windowBuckets === 'object') {
    for (const [windowId, bucket] of Object.entries(candidate.windowBuckets)) {
      if (bucket === 'compact' || bucket === 'wide') {
        windowBuckets[windowId] = bucket;
      }
    }
  }
  const pausedPairs = Array.isArray(candidate.pausedPairs)
    ? candidate.pausedPairs.filter(isPausedSplitPair)
    : [];
  return { windowBuckets, pausedPairs };
}

export function classifyWindowWidth(
  width: number,
  previousBucket?: WindowSizeBucket,
  thresholdPx: number = SPLIT_VIEW_THRESHOLD_PX,
): WindowSizeBucket {
  if (previousBucket === 'compact') {
    return width >= thresholdPx + SPLIT_VIEW_HYSTERESIS_PX ? 'wide' : 'compact';
  }
  return width < thresholdPx ? 'compact' : 'wide';
}

const TITLE_SEPARATOR_PATTERN = /\s+(?:-|–|—|\|)\s+/;
const COUNTER_PATTERN = /\(\d+\)/g;

export function formatShortTabLabel(title: string): string {
  const trimmed = title.trim();
  if (!trimmed) {
    return 'Tab';
  }
  const firstSegment = trimmed.split(TITLE_SEPARATOR_PATTERN)[0]?.trim() || trimmed;
  const cleaned = firstSegment.replace(COUNTER_PATTERN, '').replace(/\s+/g, ' ').trim();
  const words = (cleaned || firstSegment).split(' ').filter(Boolean);
  if (words.length <= 1) {
    return words[0] ?? trimmed;
  }
  const firstWord = words[0] ?? '';
  const secondWord = words[1] ?? '';
  if (firstWord.length > 14) {
    return firstWord;
  }
  return `${firstWord} ${secondWord}`;
}

export function makePausedPairId(leftTabId: number, rightTabId: number): string {
  return `${leftTabId}:${rightTabId}`;
}
