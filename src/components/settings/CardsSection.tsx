import { type ReactNode, useState } from 'react';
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

interface DynamicCardControlProps {
  readonly title: string;
  readonly description: string;
  readonly sectionLabel: string;
  readonly switchLabel: string;
  readonly decreaseLabel: string;
  readonly increaseLabel: string;
  readonly countLabel: string;
  readonly enabled: boolean;
  readonly limit: number;
  readonly onToggle: () => void;
  readonly onUpdateLimit: (nextLimit: number) => void;
  readonly notice?: ReactNode;
  readonly footer?: ReactNode;
}

function DynamicCardControl({
  title,
  description,
  sectionLabel,
  switchLabel,
  decreaseLabel,
  increaseLabel,
  countLabel,
  enabled,
  limit,
  onToggle,
  onUpdateLimit,
  notice,
  footer,
}: DynamicCardControlProps) {
  const isDecreaseDisabled = !enabled || limit <= MIN_DYNAMIC_CARD_ITEMS;
  const isIncreaseDisabled = !enabled || limit >= MAX_DYNAMIC_CARD_ITEMS;

  return (
    <section
      aria-label={sectionLabel}
      className="flex flex-col gap-[8px] rounded-[5px] border border-card-border bg-page-bg p-[8px]"
    >
      <div className="flex items-start justify-between gap-[10px]">
        <div className="flex min-w-0 flex-col gap-[2px]">
          <span className="text-[11px] leading-[15px] font-semibold text-card-text">{title}</span>
          <span className="text-[10px] leading-[14px] text-text-muted">{description}</span>
        </div>
        <button
          type="button"
          role="switch"
          aria-checked={enabled}
          aria-label={switchLabel}
          onClick={onToggle}
          className={`relative mt-[1px] inline-flex h-[18px] w-[32px] shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
            enabled ? 'border-accent bg-accent' : 'border-card-border bg-text-muted/35'
          }`}
        >
          <span
            aria-hidden="true"
            className={`inline-block h-[12px] w-[12px] rounded-full bg-white shadow-sm transition-transform ${
              enabled ? 'translate-x-[16px]' : 'translate-x-[2px]'
            }`}
          />
        </button>
      </div>

      {notice}

      <div
        className={`flex items-center justify-between gap-[8px] border-t border-card-border pt-[7px] transition-opacity ${
          enabled ? 'opacity-100' : 'opacity-45'
        }`}
      >
        <span className="text-[10px] leading-[14px] font-medium text-card-text">Items to show</span>
        <div className="inline-flex items-center gap-[4px]">
          <button
            type="button"
            aria-label={decreaseLabel}
            disabled={isDecreaseDisabled}
            onClick={() => {
              if (!isDecreaseDisabled) {
                onUpdateLimit(Math.max(MIN_DYNAMIC_CARD_ITEMS, limit - 1));
              }
            }}
            className="inline-flex h-[20px] w-[20px] cursor-pointer items-center justify-center rounded-[4px] border border-card-border bg-card-bg p-0 text-[12px] leading-none font-semibold text-card-text transition-colors hover:border-accent hover:bg-item-hover-bg hover:text-item-hover-text disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-card-border disabled:hover:bg-card-bg disabled:hover:text-card-text"
          >
            -
          </button>
          <output
            aria-label={countLabel}
            className="min-w-[22px] text-center text-[11px] leading-[15px] font-semibold text-card-text tabular-nums"
          >
            {limit}
          </output>
          <button
            type="button"
            aria-label={increaseLabel}
            disabled={isIncreaseDisabled}
            onClick={() => {
              if (!isIncreaseDisabled) {
                onUpdateLimit(Math.min(MAX_DYNAMIC_CARD_ITEMS, limit + 1));
              }
            }}
            className="inline-flex h-[20px] w-[20px] cursor-pointer items-center justify-center rounded-[4px] border border-card-border bg-card-bg p-0 text-[12px] leading-none font-semibold text-card-text transition-colors hover:border-accent hover:bg-item-hover-bg hover:text-item-hover-text disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-card-border disabled:hover:bg-card-bg disabled:hover:text-card-text"
          >
            +
          </button>
        </div>
      </div>

      {footer}
    </section>
  );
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
  const effectiveTrendingEnabled = trendingContent.enabled && hasHistoryPermission;
  const trendingLimit = clampItemLimit(trendingContent.limit);

  const visiblePermissionNotice = hasHistoryPermission ? null : permissionNotice;
  const showPermissionNeededHint =
    !visiblePermissionNotice && trendingContent.enabled && !hasHistoryPermission;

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

  return (
    <div className="flex flex-col gap-[8px]">
      <DynamicCardControl
        title="Trending Content"
        description="Top links from the last 10 days (100% local)"
        sectionLabel="Trending Content card settings"
        switchLabel="Show Trending Content card"
        decreaseLabel="Decrease Trending Content items"
        increaseLabel="Increase Trending Content items"
        countLabel="Trending Content items count"
        enabled={effectiveTrendingEnabled}
        limit={trendingLimit}
        onToggle={handleToggleTrendingContent}
        onUpdateLimit={(limit) => onUpdateTrendingContent({ limit })}
        notice={
          visiblePermissionNotice ? (
            <p role="status" className="m-0 text-[10px] leading-[14px] text-text-muted">
              {visiblePermissionNotice}
            </p>
          ) : showPermissionNeededHint ? (
            <p className="m-0 text-[10px] leading-[14px] text-text-muted">
              {HISTORY_PERMISSION_NEEDED_HINT}
            </p>
          ) : undefined
        }
        footer={
          hasHistoryPermission && effectiveTrendingEnabled && onRevokeHistoryPermission ? (
            <div className="flex justify-end">
              <button
                type="button"
                onClick={() => void onRevokeHistoryPermission()}
                className="cursor-pointer border-0 bg-transparent p-0 text-[10px] leading-[14px] text-text-muted underline hover:text-card-text"
              >
                Revoke history access
              </button>
            </div>
          ) : undefined
        }
      />

      <DynamicCardControl
        title="Recently Closed"
        description="Recently closed tabs card on Main"
        sectionLabel="Recently Closed card settings"
        switchLabel="Show Recently Closed card"
        decreaseLabel="Decrease Recently Closed items"
        increaseLabel="Increase Recently Closed items"
        countLabel="Recently Closed items count"
        enabled={recentlyClosed.enabled}
        limit={recentlyClosedLimit}
        onToggle={() => onUpdateRecentlyClosed({ enabled: !recentlyClosed.enabled })}
        onUpdateLimit={(limit) => onUpdateRecentlyClosed({ limit })}
      />
    </div>
  );
}
