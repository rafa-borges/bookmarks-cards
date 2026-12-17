import { useState } from 'react';
import {
  type DynamicCardConfig,
  MAX_DYNAMIC_CARD_ITEMS,
  MIN_DYNAMIC_CARD_ITEMS,
} from '../../helpers/extension-settings.ts';

export const CARDS_SECTION_ID = 'cards';

const HISTORY_PERMISSION_DENIED_NOTICE =
  'History access is required for Trending Content and stays 100% local.';
const HISTORY_PERMISSION_NEEDED_HINT = 'History access needed — toggle on to enable';

export interface CardsSectionProps {
  recentlyClosed: DynamicCardConfig;
  onUpdateRecentlyClosed: (patch: Partial<DynamicCardConfig>) => void;
  trendingContent: DynamicCardConfig;
  onUpdateTrendingContent: (patch: Partial<DynamicCardConfig>) => void;
  hasHistoryPermission: boolean;
  onRequestHistoryPermission: () => Promise<boolean>;
  onRevokeHistoryPermission?: () => Promise<void>;
}

function clampItemLimit(limit: number): number {
  return Math.min(MAX_DYNAMIC_CARD_ITEMS, Math.max(MIN_DYNAMIC_CARD_ITEMS, Math.round(limit)));
}

export function CardsSection({
  recentlyClosed,
  onUpdateRecentlyClosed,
  trendingContent,
  onUpdateTrendingContent,
  hasHistoryPermission,
  onRequestHistoryPermission,
  onRevokeHistoryPermission,
}: CardsSectionProps) {
  const [permissionNotice, setPermissionNotice] = useState<string | null>(null);
  const [isRequestingPermission, setIsRequestingPermission] = useState(false);

  const recentlyClosedLimit = clampItemLimit(recentlyClosed.limit);
  const isRecentlyClosedDecreaseDisabled =
    !recentlyClosed.enabled || recentlyClosedLimit <= MIN_DYNAMIC_CARD_ITEMS;
  const isRecentlyClosedIncreaseDisabled =
    !recentlyClosed.enabled || recentlyClosedLimit >= MAX_DYNAMIC_CARD_ITEMS;

  const effectiveTrendingEnabled = trendingContent.enabled && hasHistoryPermission;
  const trendingLimit = clampItemLimit(trendingContent.limit);
  const isTrendingDecreaseDisabled =
    !effectiveTrendingEnabled || trendingLimit <= MIN_DYNAMIC_CARD_ITEMS;
  const isTrendingIncreaseDisabled =
    !effectiveTrendingEnabled || trendingLimit >= MAX_DYNAMIC_CARD_ITEMS;

  const visiblePermissionNotice = hasHistoryPermission ? null : permissionNotice;
  const showPermissionNeededHint =
    !visiblePermissionNotice && trendingContent.enabled && !hasHistoryPermission;

  const handleDecreaseRecentlyClosed = () => {
    if (isRecentlyClosedDecreaseDisabled) {
      return;
    }
    onUpdateRecentlyClosed({ limit: Math.max(MIN_DYNAMIC_CARD_ITEMS, recentlyClosedLimit - 1) });
  };

  const handleIncreaseRecentlyClosed = () => {
    if (isRecentlyClosedIncreaseDisabled) {
      return;
    }
    onUpdateRecentlyClosed({ limit: Math.min(MAX_DYNAMIC_CARD_ITEMS, recentlyClosedLimit + 1) });
  };

  const handleToggleTrendingContent = () => {
    if (effectiveTrendingEnabled) {
      setPermissionNotice(null);
      onUpdateTrendingContent({ enabled: false });
      return;
    }

    if (hasHistoryPermission) {
      setPermissionNotice(null);
      onUpdateTrendingContent({ enabled: true });
      return;
    }

    if (isRequestingPermission) {
      return;
    }

    // Must invoke chrome.permissions.request synchronously inside the direct user click handler
    const requestPromise = onRequestHistoryPermission();
    setIsRequestingPermission(true);

    void Promise.resolve(requestPromise)
      .then((granted) => {
        setIsRequestingPermission(false);
        if (granted) {
          setPermissionNotice(null);
          onUpdateTrendingContent({ enabled: true });
        } else {
          setPermissionNotice(HISTORY_PERMISSION_DENIED_NOTICE);
        }
      })
      .catch(() => {
        setIsRequestingPermission(false);
        setPermissionNotice(HISTORY_PERMISSION_DENIED_NOTICE);
      });
  };

  const handleDecreaseTrending = () => {
    if (isTrendingDecreaseDisabled) {
      return;
    }
    onUpdateTrendingContent({ limit: Math.max(MIN_DYNAMIC_CARD_ITEMS, trendingLimit - 1) });
  };

  const handleIncreaseTrending = () => {
    if (isTrendingIncreaseDisabled) {
      return;
    }
    onUpdateTrendingContent({ limit: Math.min(MAX_DYNAMIC_CARD_ITEMS, trendingLimit + 1) });
  };

  return (
    <div className="flex flex-col gap-[8px]">
      <section
        aria-label="Trending Content card settings"
        className="flex flex-col gap-[8px] rounded-[5px] border border-card-border bg-page-bg p-[8px]"
      >
        <div className="flex items-start justify-between gap-[10px]">
          <div className="flex min-w-0 flex-col gap-[2px]">
            <span className="text-[11px] leading-[15px] font-semibold text-card-text">
              Trending Content
            </span>
            <span className="text-[10px] leading-[14px] text-text-muted">
              Top links from the last 10 days (100% local)
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={effectiveTrendingEnabled}
            aria-label="Show Trending Content card"
            onClick={handleToggleTrendingContent}
            className={`relative mt-[1px] inline-flex h-[18px] w-[32px] shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
              effectiveTrendingEnabled
                ? 'border-accent bg-accent'
                : 'border-card-border bg-text-muted/35'
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-block h-[12px] w-[12px] rounded-full bg-white shadow-sm transition-transform ${
                effectiveTrendingEnabled ? 'translate-x-[16px]' : 'translate-x-[2px]'
              }`}
            />
          </button>
        </div>

        {visiblePermissionNotice && (
          <p role="status" className="m-0 text-[10px] leading-[14px] text-text-muted">
            {visiblePermissionNotice}
          </p>
        )}

        {showPermissionNeededHint && (
          <p className="m-0 text-[10px] leading-[14px] text-text-muted">
            {HISTORY_PERMISSION_NEEDED_HINT}
          </p>
        )}

        <div
          className={`flex items-center justify-between gap-[8px] border-t border-card-border pt-[7px] transition-opacity ${
            effectiveTrendingEnabled ? 'opacity-100' : 'opacity-45'
          }`}
        >
          <span className="text-[10px] leading-[14px] font-medium text-card-text">
            Items to show
          </span>
          <div className="inline-flex items-center gap-[4px]">
            <button
              type="button"
              aria-label="Decrease Trending Content items"
              disabled={isTrendingDecreaseDisabled}
              onClick={handleDecreaseTrending}
              className="inline-flex h-[20px] w-[20px] cursor-pointer items-center justify-center rounded-[4px] border border-card-border bg-card-bg p-0 text-[12px] leading-none font-semibold text-card-text transition-colors hover:border-accent hover:bg-item-hover-bg hover:text-item-hover-text disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-card-border disabled:hover:bg-card-bg disabled:hover:text-card-text"
            >
              -
            </button>
            <output
              aria-label="Trending Content items count"
              className="min-w-[22px] text-center text-[11px] leading-[15px] font-semibold text-card-text tabular-nums"
            >
              {trendingLimit}
            </output>
            <button
              type="button"
              aria-label="Increase Trending Content items"
              disabled={isTrendingIncreaseDisabled}
              onClick={handleIncreaseTrending}
              className="inline-flex h-[20px] w-[20px] cursor-pointer items-center justify-center rounded-[4px] border border-card-border bg-card-bg p-0 text-[12px] leading-none font-semibold text-card-text transition-colors hover:border-accent hover:bg-item-hover-bg hover:text-item-hover-text disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-card-border disabled:hover:bg-card-bg disabled:hover:text-card-text"
            >
              +
            </button>
          </div>
        </div>

        {hasHistoryPermission && effectiveTrendingEnabled && onRevokeHistoryPermission && (
          <div className="flex justify-end">
            <button
              type="button"
              onClick={() => void onRevokeHistoryPermission()}
              className="cursor-pointer border-0 bg-transparent p-0 text-[10px] leading-[14px] text-text-muted underline hover:text-card-text"
            >
              Revoke history access
            </button>
          </div>
        )}
      </section>

      <section
        aria-label="Recently Closed card settings"
        className="flex flex-col gap-[8px] rounded-[5px] border border-card-border bg-page-bg p-[8px]"
      >
        <div className="flex items-start justify-between gap-[10px]">
          <div className="flex min-w-0 flex-col gap-[2px]">
            <span className="text-[11px] leading-[15px] font-semibold text-card-text">
              Recently Closed
            </span>
            <span className="text-[10px] leading-[14px] text-text-muted">
              Recently closed tabs card on Main
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={recentlyClosed.enabled}
            aria-label="Show Recently Closed card"
            onClick={() => onUpdateRecentlyClosed({ enabled: !recentlyClosed.enabled })}
            className={`relative mt-[1px] inline-flex h-[18px] w-[32px] shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
              recentlyClosed.enabled
                ? 'border-accent bg-accent'
                : 'border-card-border bg-text-muted/35'
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-block h-[12px] w-[12px] rounded-full bg-white shadow-sm transition-transform ${
                recentlyClosed.enabled ? 'translate-x-[16px]' : 'translate-x-[2px]'
              }`}
            />
          </button>
        </div>

        <div
          className={`flex items-center justify-between gap-[8px] border-t border-card-border pt-[7px] transition-opacity ${
            recentlyClosed.enabled ? 'opacity-100' : 'opacity-45'
          }`}
        >
          <span className="text-[10px] leading-[14px] font-medium text-card-text">
            Items to show
          </span>
          <div className="inline-flex items-center gap-[4px]">
            <button
              type="button"
              aria-label="Decrease Recently Closed items"
              disabled={isRecentlyClosedDecreaseDisabled}
              onClick={handleDecreaseRecentlyClosed}
              className="inline-flex h-[20px] w-[20px] cursor-pointer items-center justify-center rounded-[4px] border border-card-border bg-card-bg p-0 text-[12px] leading-none font-semibold text-card-text transition-colors hover:border-accent hover:bg-item-hover-bg hover:text-item-hover-text disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-card-border disabled:hover:bg-card-bg disabled:hover:text-card-text"
            >
              -
            </button>
            <output
              aria-label="Recently Closed items count"
              className="min-w-[22px] text-center text-[11px] leading-[15px] font-semibold text-card-text tabular-nums"
            >
              {recentlyClosedLimit}
            </output>
            <button
              type="button"
              aria-label="Increase Recently Closed items"
              disabled={isRecentlyClosedIncreaseDisabled}
              onClick={handleIncreaseRecentlyClosed}
              className="inline-flex h-[20px] w-[20px] cursor-pointer items-center justify-center rounded-[4px] border border-card-border bg-card-bg p-0 text-[12px] leading-none font-semibold text-card-text transition-colors hover:border-accent hover:bg-item-hover-bg hover:text-item-hover-text disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-card-border disabled:hover:bg-card-bg disabled:hover:text-card-text"
            >
              +
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
