import { useMemo } from 'react';
import {
  type BookmarkLookup,
  buildBookmarkLookup,
  resolveBookmarkedLink,
} from '../../helpers/bookmark-match.ts';
import { formatShortTabLabel, SPLIT_VIEW_THRESHOLD_PX } from '../../helpers/split-view-shared.ts';
import type { UseSplitViewResult } from '../../hooks/useSplitView.ts';
import type { BookmarkCard } from '../../types/BookmarkCards.ts';

export const SPLIT_VIEW_SECTION_ID = 'split-view';

export interface SplitViewSectionProps {
  splitViewState: UseSplitViewResult;
  bookmarkCards?: readonly BookmarkCard[];
  bookmarkLookup?: BookmarkLookup;
  getFaviconUrl?: (pageUrl: string) => string;
}

interface ResolvedPairSide {
  shortLabel: string;
  fullLabel: string;
  icon: string;
}

function resolvePairSide(
  title: string,
  url: string | undefined,
  bookmarkLookup: BookmarkLookup,
  getFaviconUrl?: (pageUrl: string) => string,
): ResolvedPairSide {
  const resolved = resolveBookmarkedLink(url, title, bookmarkLookup, getFaviconUrl);
  const bookmarkedName = resolved.bookmark?.name?.trim();

  return {
    shortLabel: formatShortTabLabel(resolved.title),
    fullLabel: bookmarkedName ? `${bookmarkedName} (${title})` : title,
    icon: resolved.icon,
  };
}

export function SplitViewSection({
  splitViewState,
  bookmarkCards = [],
  bookmarkLookup: providedBookmarkLookup,
  getFaviconUrl,
}: SplitViewSectionProps) {
  const { isSupported, settings, pausedPairs, setEnabled, restorePair, dismissPair } =
    splitViewState;

  const fallbackBookmarkLookup = useMemo(
    () => (providedBookmarkLookup ? undefined : buildBookmarkLookup(bookmarkCards)),
    [providedBookmarkLookup, bookmarkCards],
  );
  const bookmarkLookup = providedBookmarkLookup ?? fallbackBookmarkLookup ?? new Map();

  if (!isSupported) {
    return (
      <section
        aria-label="Auto Split View settings"
        className="rounded-[5px] border border-card-border bg-page-bg p-[8px]"
      >
        <p className="m-0 text-[11px] leading-[16px] text-text-muted">
          Automatic Split View management requires Chrome 155 or later with the Tabs Split View API.
        </p>
      </section>
    );
  }

  return (
    <div className="flex flex-col gap-[8px]">
      <section
        aria-label="Auto Split View settings"
        className="flex flex-col gap-[2px] rounded-[5px] border border-card-border bg-page-bg p-[8px]"
      >
        <div className="flex items-start justify-between gap-[10px]">
          <div className="flex min-w-0 flex-col gap-[2px]">
            <span className="text-[11px] leading-[15px] font-semibold text-card-text">
              Auto-unsplit below {SPLIT_VIEW_THRESHOLD_PX} px
            </span>
            <span className="text-[10px] leading-[14px] text-text-muted">
              Un-split views on small screens, restore when wide
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={settings.enabled}
            aria-label={`Auto-unsplit below ${SPLIT_VIEW_THRESHOLD_PX} px`}
            onClick={() => setEnabled(!settings.enabled)}
            className={`relative mt-[1px] inline-flex h-[18px] w-[32px] shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
              settings.enabled ? 'border-accent bg-accent' : 'border-card-border bg-text-muted/35'
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-block h-[12px] w-[12px] rounded-full bg-white shadow-sm transition-transform ${
                settings.enabled ? 'translate-x-[16px]' : 'translate-x-[2px]'
              }`}
            />
          </button>
        </div>
      </section>

      {pausedPairs.length > 0 && (
        <section aria-label="Paused split pairs" className="flex flex-col gap-[5px]">
          <span className="px-[4px] text-[9px] font-semibold tracking-wider text-text-muted uppercase">
            Paused pairs ({pausedPairs.length})
          </span>
          <ul className="m-0 flex max-h-[140px] list-none flex-col gap-[4px] overflow-y-auto p-0">
            {pausedPairs.map((pair) => {
              const left = resolvePairSide(
                pair.leftTitle,
                pair.leftUrl,
                bookmarkLookup,
                getFaviconUrl,
              );
              const right = resolvePairSide(
                pair.rightTitle,
                pair.rightUrl,
                bookmarkLookup,
                getFaviconUrl,
              );

              return (
                <li
                  key={pair.id}
                  className="flex items-center justify-between gap-[6px] rounded-[4px] border border-card-border bg-page-bg px-[6px] py-[4px]"
                >
                  <span
                    className="flex min-w-0 flex-1 items-center gap-[4px] text-[10px] leading-[14px] text-card-text"
                    title={`${left.fullLabel} | ${right.fullLabel}`}
                  >
                    <span className="inline-flex min-w-0 items-center gap-[4px]">
                      {left.icon && (
                        <img src={left.icon} alt="" className="h-[13px] w-[13px] shrink-0" />
                      )}
                      <span className="truncate">{left.shortLabel}</span>
                    </span>
                    <span aria-hidden="true" className="shrink-0 text-text-muted">
                      |
                    </span>
                    <span className="inline-flex min-w-0 items-center gap-[4px]">
                      {right.icon && (
                        <img src={right.icon} alt="" className="h-[13px] w-[13px] shrink-0" />
                      )}
                      <span className="truncate">{right.shortLabel}</span>
                    </span>
                  </span>
                  <span className="inline-flex shrink-0 items-center gap-[3px]">
                    <button
                      type="button"
                      onClick={() => void restorePair(pair.id)}
                      className="cursor-pointer rounded-[3px] border border-card-border bg-card-bg px-[5px] py-[1px] text-[9px] leading-[13px] font-medium text-card-text hover:border-accent hover:bg-item-hover-bg hover:text-item-hover-text"
                    >
                      Restore
                    </button>
                    <button
                      type="button"
                      aria-label={`Dismiss paused pair ${left.shortLabel} and ${right.shortLabel}`}
                      onClick={() => void dismissPair(pair.id)}
                      className="inline-flex h-[16px] w-[16px] cursor-pointer items-center justify-center rounded-[3px] border-0 bg-transparent p-0 text-[11px] leading-none text-text-muted hover:bg-item-hover-bg hover:text-item-hover-text"
                    >
                      ×
                    </button>
                  </span>
                </li>
              );
            })}
          </ul>
        </section>
      )}
    </div>
  );
}
