import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { formatShortTabLabel, SPLIT_VIEW_THRESHOLD_PX } from '../helpers/split-view.ts';
import { normalizeUrl } from '../helpers/url-normalize.ts';
import type { UseSplitViewResult } from '../hooks/useSplitView.ts';
import { type BookmarkCard, type BookmarkCardItem, getFaviconUrl } from '../types/BookmarkCards.ts';

interface SplitViewPopoverProps {
  splitViewState: UseSplitViewResult;
  bookmarkCards?: readonly BookmarkCard[];
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

interface ResolvedPairSide {
  shortLabel: string;
  fullLabel: string;
  icon: string;
}

function SplitPaneIcon() {
  return (
    <svg
      width="11"
      height="11"
      viewBox="0 0 12 12"
      fill="none"
      aria-hidden="true"
      className="shrink-0"
    >
      <rect
        x="1"
        y="1.75"
        width="10"
        height="8.5"
        rx="1.5"
        stroke="currentColor"
        strokeWidth="1.2"
      />
      <line x1="6" y1="2" x2="6" y2="10" stroke="currentColor" strokeWidth="1.2" />
    </svg>
  );
}

function resolvePairSide(
  title: string,
  url: string | undefined,
  bookmarksByNormalizedUrl: ReadonlyMap<string, BookmarkCardItem>,
): ResolvedPairSide {
  const normalized = url ? normalizeUrl(url) : null;
  const bookmark = normalized ? bookmarksByNormalizedUrl.get(normalized) : undefined;
  const baseLabel = bookmark?.name?.trim() || title;
  const icon = bookmark?.icon || (url ? getFaviconUrl(url) : '');

  return {
    shortLabel: formatShortTabLabel(baseLabel),
    fullLabel: bookmark?.name?.trim() ? `${bookmark.name} (${title})` : title,
    icon,
  };
}

export function SplitViewPopover({
  splitViewState,
  bookmarkCards = [],
  isOpen: controlledIsOpen,
  onOpenChange,
}: SplitViewPopoverProps) {
  const [uncontrolledIsOpen, setUncontrolledIsOpen] = useState(false);
  const isOpen = controlledIsOpen ?? uncontrolledIsOpen;
  const setIsOpen = useCallback(
    (nextOpen: boolean) => {
      if (controlledIsOpen === undefined) {
        setUncontrolledIsOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
    },
    [controlledIsOpen, onOpenChange],
  );
  const containerRef = useRef<HTMLDivElement>(null);

  const { isSupported, settings, pausedPairs, setEnabled, restorePair, dismissPair } =
    splitViewState;

  const bookmarksByNormalizedUrl = useMemo(() => {
    const map = new Map<string, BookmarkCardItem>();
    for (const card of bookmarkCards) {
      if (card.isVirtual) {
        continue;
      }
      for (const item of card.items) {
        const normalized = normalizeUrl(item.url);
        if (normalized && !map.has(normalized)) {
          map.set(normalized, item);
        }
      }
    }
    return map;
  }, [bookmarkCards]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isOpen, setIsOpen]);

  const triggerAriaLabel = settings.enabled
    ? `Split View settings (auto-unsplit enabled below ${SPLIT_VIEW_THRESHOLD_PX} px${
        pausedPairs.length > 0 ? `, ${pausedPairs.length} paused` : ''
      })`
    : 'Split View settings';

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={triggerAriaLabel}
        className="inline-flex cursor-pointer items-center gap-[5px] rounded-[4px] border border-card-border bg-card-bg px-[6px] py-[2px] text-[10px] leading-[14px] font-medium text-card-text hover:border-accent hover:bg-item-hover-bg hover:text-item-hover-text"
      >
        <SplitPaneIcon />
        <span>Split View</span>
        {isSupported && pausedPairs.length > 0 ? (
          <span className="rounded-full bg-accent px-[5px] text-[9px] leading-[13px] font-semibold text-white">
            {pausedPairs.length}
          </span>
        ) : (
          isSupported &&
          settings.enabled && (
            <span
              aria-hidden="true"
              className="inline-block h-[6px] w-[6px] shrink-0 rounded-full bg-accent"
            />
          )
        )}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Split View settings"
          className="absolute bottom-full left-0 z-50 mb-[6px] w-[288px] rounded-[6px] border-2 border-accent bg-card-bg p-[10px] text-card-text shadow-lg"
        >
          <div className="mb-[8px] flex items-center justify-between gap-[6px]">
            <span className="text-[9px] font-semibold tracking-wider text-text-muted uppercase">
              Auto Split View
            </span>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Close Split View settings"
              className="inline-flex h-[18px] w-[18px] cursor-pointer items-center justify-center rounded-[4px] border-0 bg-transparent p-0 text-[13px] leading-none text-text-muted transition-colors hover:bg-item-hover-bg hover:text-item-hover-text"
            >
              ×
            </button>
          </div>

          {!isSupported ? (
            <p className="m-0 text-[11px] leading-[16px] text-text-muted">
              Automatic Split View management requires Chrome 155 or later with the Tabs Split View
              API.
            </p>
          ) : (
            <div className="flex flex-col gap-[8px]">
              {/* Master toggle */}
              <div className="flex flex-col gap-[2px]">
                <div className="flex items-center justify-between gap-[10px]">
                  <span className="text-[11px] leading-[15px] font-semibold text-card-text">
                    Auto-unsplit below {SPLIT_VIEW_THRESHOLD_PX} px
                  </span>
                  <button
                    type="button"
                    role="switch"
                    aria-checked={settings.enabled}
                    aria-label={`Auto-unsplit below ${SPLIT_VIEW_THRESHOLD_PX} px`}
                    onClick={() => setEnabled(!settings.enabled)}
                    className={`relative inline-flex h-[18px] w-[32px] shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
                      settings.enabled
                        ? 'border-accent bg-accent'
                        : 'border-card-border bg-text-muted/35'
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
                <div className="text-[10px] leading-[14px] text-text-muted">
                  Un-split views on small screens, restore when wide
                </div>
              </div>

              {/* Paused pairs */}
              {pausedPairs.length > 0 && (
                <>
                  <div className="border-t border-card-border" />
                  <section aria-label="Paused split pairs" className="flex flex-col gap-[5px]">
                    <span className="text-[9px] font-semibold tracking-wider text-text-muted uppercase">
                      Paused pairs ({pausedPairs.length})
                    </span>
                    <ul className="m-0 flex max-h-[120px] list-none flex-col gap-[4px] overflow-y-auto p-0">
                      {pausedPairs.map((pair) => {
                        const left = resolvePairSide(
                          pair.leftTitle,
                          pair.leftUrl,
                          bookmarksByNormalizedUrl,
                        );
                        const right = resolvePairSide(
                          pair.rightTitle,
                          pair.rightUrl,
                          bookmarksByNormalizedUrl,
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
                                  <img
                                    src={left.icon}
                                    alt=""
                                    className="h-[13px] w-[13px] shrink-0"
                                  />
                                )}
                                <span className="truncate">{left.shortLabel}</span>
                              </span>
                              <span aria-hidden="true" className="shrink-0 text-text-muted">
                                |
                              </span>
                              <span className="inline-flex min-w-0 items-center gap-[4px]">
                                {right.icon && (
                                  <img
                                    src={right.icon}
                                    alt=""
                                    className="h-[13px] w-[13px] shrink-0"
                                  />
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
                </>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}
