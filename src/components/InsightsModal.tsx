import {
  type KeyboardEvent as ReactKeyboardEvent,
  useCallback,
  useEffect,
  useRef,
  useState,
} from 'react';
import { createPortal } from 'react-dom';
import type { AddCandidate } from '../helpers/bookmark-insights.ts';
import { getSafeHref } from '../helpers/link-click.ts';
import { formatRelativeTime } from '../helpers/url-normalize.ts';
import type { UseBookmarkInsightsResult } from '../hooks/useBookmarkInsights.ts';
import { useDismissibleLayer } from '../hooks/useDismissibleLayer.ts';
import { useFocusTrap } from '../hooks/useFocusTrap.ts';
import type { BookmarkCard } from '../types/BookmarkCards.ts';

type InsightsTab = 'add' | 'cleanup';
const INSIGHTS_TABS: readonly InsightsTab[] = ['add', 'cleanup'];

interface InsightsModalProps {
  cards: readonly BookmarkCard[];
  insightsState: UseBookmarkInsightsResult;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

function formatAddedDate(dateAdded: number | undefined): string {
  if (!dateAdded) {
    return 'Added earlier';
  }
  return `Added ${new Date(dateAdded).toLocaleDateString('en-GB', {
    month: 'short',
    year: 'numeric',
  })}`;
}

export function InsightsModal({
  cards,
  insightsState,
  isOpen: controlledOpen,
  onOpenChange,
}: InsightsModalProps) {
  const [uncontrolledOpen, setUncontrolledOpen] = useState(false);
  const isOpen = controlledOpen ?? uncontrolledOpen;
  const setIsOpen = useCallback(
    (nextOpen: boolean) => {
      if (controlledOpen === undefined) {
        setUncontrolledOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
    },
    [controlledOpen, onOpenChange],
  );
  const [activeTab, setActiveTab] = useState<InsightsTab>('add');
  const [selectedFolders, setSelectedFolders] = useState<Record<string, string>>({});
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const tabRefs = useRef<Partial<Record<InsightsTab, HTMLButtonElement | null>>>({});

  const folders = cards.filter((card) => !card.isVirtual);
  const defaultFolderId = folders[0]?.id ?? '1';

  const {
    hasHistoryPermission,
    isHistoryApiAvailable,
    isAnalyzing,
    dimUnusedOnCards,
    insights,
    lastRemoved,
    requestHistoryPermission,
    revokeHistoryPermission,
    refresh,
    setDimUnusedOnCards,
    addCandidate,
    dismissCandidate,
    removeBookmark,
    undoLastRemove,
    keepBookmark,
  } = insightsState;

  const totalSuggestions = insights.addCandidates.length + insights.cleanupCandidates.length;

  useEffect(() => {
    if (!isOpen || !hasHistoryPermission) {
      return;
    }
    void refresh();
  }, [hasHistoryPermission, isOpen, refresh]);

  const handleDismiss = useCallback(() => {
    setIsOpen(false);
  }, [setIsOpen]);

  useDismissibleLayer({
    isOpen,
    onDismiss: handleDismiss,
    closeOnOutsideClick: false,
  });

  useFocusTrap({
    isOpen,
    containerRef: dialogRef,
    returnFocusRef: triggerRef,
  });

  const handleTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % INSIGHTS_TABS.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + INSIGHTS_TABS.length) % INSIGHTS_TABS.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = INSIGHTS_TABS.length - 1;
    }

    if (nextIndex !== null) {
      const nextTab = INSIGHTS_TABS[nextIndex];
      if (nextTab) {
        event.preventDefault();
        event.stopPropagation();
        setActiveTab(nextTab);
        tabRefs.current[nextTab]?.focus();
      }
    }
  };

  const handleOpen = () => {
    setIsOpen(true);
  };

  const handleAdd = (candidate: AddCandidate) => {
    const targetFolderId = selectedFolders[candidate.normalizedUrl] ?? defaultFolderId;
    void addCandidate(candidate, targetFolderId);
  };

  return (
    <>
      <button
        ref={triggerRef}
        type="button"
        onClick={handleOpen}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label="Open bookmark insights"
        className="inline-flex cursor-pointer items-center gap-[5px] rounded-[4px] border border-card-border bg-card-bg px-[6px] py-[2px] text-[10px] leading-[14px] font-medium text-card-text hover:border-accent hover:bg-item-hover-bg hover:text-item-hover-text"
      >
        <span>Insights</span>
        {hasHistoryPermission && totalSuggestions > 0 && (
          <span className="rounded-full bg-accent px-[5px] text-[9px] leading-[13px] font-semibold text-accent-text">
            {totalSuggestions}
          </span>
        )}
      </button>

      {isOpen &&
        createPortal(
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-[16px]">
            <button
              type="button"
              aria-label="Close insights backdrop"
              onClick={() => setIsOpen(false)}
              className="fixed inset-0 cursor-default border-0 bg-transparent p-0"
            />
            <div
              ref={dialogRef}
              tabIndex={-1}
              role="dialog"
              aria-modal="true"
              aria-label="Bookmark Insights"
              className="relative z-10 flex max-h-[82vh] w-full max-w-[680px] flex-col overflow-hidden rounded-[8px] border-2 border-accent bg-card-bg text-card-text shadow-2xl"
            >
              {/* Modal Header */}
              <header className="flex items-center justify-between gap-[10px] border-b border-card-border bg-header-bg px-[14px] py-[10px]">
                <h2 className="m-0 font-heading text-[14px] leading-[20px] font-semibold text-header-text">
                  Bookmark Insights
                </h2>
                <div className="flex items-center gap-[10px]">
                  {hasHistoryPermission && (
                    <>
                      <label className="inline-flex cursor-pointer items-center gap-[5px] text-[11px] text-card-text select-none">
                        <input
                          type="checkbox"
                          checked={dimUnusedOnCards}
                          onChange={(event) => setDimUnusedOnCards(event.target.checked)}
                          className="cursor-pointer accent-accent"
                        />
                        <span>Dim unused on cards</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => void refresh()}
                        disabled={isAnalyzing}
                        aria-label="Refresh insights"
                        title="Refresh insights"
                        className="cursor-pointer rounded-[4px] border border-card-border bg-card-bg px-[6px] py-[2px] text-[11px] text-card-text hover:border-accent hover:bg-item-hover-bg hover:text-item-hover-text disabled:opacity-50"
                      >
                        ↻
                      </button>
                    </>
                  )}
                  <button
                    type="button"
                    onClick={() => setIsOpen(false)}
                    aria-label="Close insights"
                    className="cursor-pointer rounded-[4px] border border-card-border bg-card-bg px-[6px] py-[2px] text-[11px] text-card-text hover:border-accent hover:bg-item-hover-bg hover:text-item-hover-text"
                  >
                    ✕
                  </button>
                </div>
              </header>

              {/* Opt-in Gate when History Permission is not yet granted */}
              {!hasHistoryPermission ? (
                <div className="flex flex-col items-center gap-[12px] px-[24px] py-[28px] text-center">
                  <p className="m-0 max-w-[480px] font-body text-[13px] leading-[20px] text-card-text">
                    Discover frequently visited sites worth bookmarking and spot bookmarks you
                    haven&apos;t visited in the last 90 days.
                  </p>
                  <p className="m-0 max-w-[460px] font-body text-[11px] leading-[17px] text-text-muted">
                    History analysis runs 100% locally inside Chrome. No browsing data ever leaves
                    your device, and you can disable access anytime.
                  </p>
                  {isHistoryApiAvailable ? (
                    <button
                      type="button"
                      onClick={() => void requestHistoryPermission()}
                      className="mt-[4px] cursor-pointer rounded-[6px] border border-card-border bg-highlight px-[14px] py-[7px] font-heading text-[12px] font-semibold text-key-text hover:bg-key-hover-bg hover:text-key-hover-text"
                    >
                      Enable History Insights
                    </button>
                  ) : (
                    <p className="m-0 text-[11px] text-text-muted">
                      History insights are available when running as a Chrome extension.
                    </p>
                  )}
                </div>
              ) : (
                <>
                  {/* Tabs */}
                  <div
                    role="tablist"
                    aria-label="Insights views"
                    className="flex border-b border-card-border bg-header-bg/50 px-[12px] pt-[8px]"
                  >
                    <button
                      ref={(node) => {
                        tabRefs.current.add = node;
                      }}
                      type="button"
                      role="tab"
                      tabIndex={activeTab === 'add' ? 0 : -1}
                      aria-selected={activeTab === 'add'}
                      onClick={() => setActiveTab('add')}
                      onKeyDown={(event) => handleTabKeyDown(event, 0)}
                      className={`mr-[6px] cursor-pointer rounded-t-[5px] border border-b-0 px-[12px] py-[6px] font-heading text-[12px] font-semibold ${
                        activeTab === 'add'
                          ? 'border-card-border bg-card-bg text-header-text'
                          : 'border-transparent bg-transparent text-text-muted hover:text-card-text'
                      }`}
                    >
                      Suggested to Add ({insights.addCandidates.length})
                    </button>
                    <button
                      ref={(node) => {
                        tabRefs.current.cleanup = node;
                      }}
                      type="button"
                      role="tab"
                      tabIndex={activeTab === 'cleanup' ? 0 : -1}
                      aria-selected={activeTab === 'cleanup'}
                      onClick={() => setActiveTab('cleanup')}
                      onKeyDown={(event) => handleTabKeyDown(event, 1)}
                      className={`cursor-pointer rounded-t-[5px] border border-b-0 px-[12px] py-[6px] font-heading text-[12px] font-semibold ${
                        activeTab === 'cleanup'
                          ? 'border-card-border bg-card-bg text-header-text'
                          : 'border-transparent bg-transparent text-text-muted hover:text-card-text'
                      }`}
                    >
                      Unused in 90d ({insights.cleanupCandidates.length})
                    </button>
                  </div>

                  {/* Undo Banner */}
                  {lastRemoved && (
                    <div className="flex items-center justify-between border-b border-card-border bg-header-bg px-[14px] py-[6px] text-[11px] text-card-text">
                      <span className="truncate">
                        Removed <strong>{lastRemoved.title}</strong>
                      </span>
                      <button
                        type="button"
                        onClick={() => void undoLastRemove()}
                        className="ml-[8px] shrink-0 cursor-pointer rounded-[4px] border border-accent bg-transparent px-[8px] py-[2px] text-[11px] font-semibold text-header-text hover:bg-header-hover-bg hover:text-header-hover-text"
                      >
                        Undo
                      </button>
                    </div>
                  )}

                  {/* Tab Content */}
                  <div className="flex-1 overflow-y-auto p-[10px]">
                    {isAnalyzing ? (
                      <p className="py-[24px] text-center text-[12px] text-text-muted">
                        Analyzing last 90 days of history…
                      </p>
                    ) : activeTab === 'add' ? (
                      insights.addCandidates.length === 0 ? (
                        <p className="py-[24px] text-center text-[12px] text-text-muted">
                          No new frequent links to suggest right now (requires 5+ visits in the last
                          60 days).
                        </p>
                      ) : (
                        <ul className="m-0 flex list-none flex-col gap-[6px] p-0">
                          {insights.addCandidates.map((candidate) => (
                            <li
                              key={candidate.normalizedUrl}
                              className="flex items-center justify-between gap-[10px] rounded-[5px] border border-card-border bg-header-bg/40 px-[10px] py-[7px]"
                            >
                              <div className="flex min-w-0 flex-1 items-center gap-[8px]">
                                {candidate.icon && (
                                  <img
                                    src={candidate.icon}
                                    alt=""
                                    className="h-[16px] w-[16px] shrink-0"
                                  />
                                )}
                                <div className="min-w-0 flex-1">
                                  <a
                                    href={getSafeHref(candidate.url)}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="block truncate font-body text-[12px] font-medium text-card-text no-underline hover:underline"
                                  >
                                    {candidate.title}
                                  </a>
                                  <div className="truncate text-[10px] text-text-muted">
                                    {candidate.domain} · {candidate.visitCount} visits ·{' '}
                                    {formatRelativeTime(candidate.lastVisitTime)}
                                  </div>
                                </div>
                              </div>

                              <div className="flex shrink-0 items-center gap-[5px]">
                                <select
                                  aria-label={`Target folder for ${candidate.title}`}
                                  value={
                                    selectedFolders[candidate.normalizedUrl] ?? defaultFolderId
                                  }
                                  onChange={(event) =>
                                    setSelectedFolders((prev) => ({
                                      ...prev,
                                      [candidate.normalizedUrl]: event.target.value,
                                    }))
                                  }
                                  className="max-w-[140px] cursor-pointer rounded-[4px] border border-card-border bg-card-bg px-[5px] py-[3px] text-[11px] text-card-text"
                                >
                                  {folders.map((folder) => (
                                    <option key={folder.id} value={folder.id}>
                                      {folder.name}
                                    </option>
                                  ))}
                                </select>
                                <button
                                  type="button"
                                  onClick={() => handleAdd(candidate)}
                                  className="cursor-pointer rounded-[4px] border border-card-border bg-highlight px-[8px] py-[3px] text-[11px] font-semibold text-key-text hover:bg-key-hover-bg hover:text-key-hover-text"
                                >
                                  Add
                                </button>
                                <button
                                  type="button"
                                  onClick={() => dismissCandidate(candidate.normalizedUrl)}
                                  aria-label={`Dismiss ${candidate.title}`}
                                  title="Don't suggest again"
                                  className="cursor-pointer rounded-[4px] border border-card-border bg-card-bg px-[6px] py-[3px] text-[11px] text-text-muted hover:border-accent hover:text-card-text"
                                >
                                  ✕
                                </button>
                              </div>
                            </li>
                          ))}
                        </ul>
                      )
                    ) : insights.cleanupCandidates.length === 0 ? (
                      <p className="py-[24px] text-center text-[12px] text-text-muted">
                        All bookmarks older than 30 days were visited in the last 90 days!
                      </p>
                    ) : (
                      <ul className="m-0 flex list-none flex-col gap-[6px] p-0">
                        {insights.cleanupCandidates.map((candidate) => (
                          <li
                            key={candidate.id}
                            className="flex items-center justify-between gap-[10px] rounded-[5px] border border-card-border bg-header-bg/40 px-[10px] py-[7px]"
                          >
                            <div className="flex min-w-0 flex-1 items-center gap-[8px]">
                              {candidate.icon && (
                                <img
                                  src={candidate.icon}
                                  alt=""
                                  className="h-[16px] w-[16px] shrink-0"
                                />
                              )}
                              <div className="min-w-0 flex-1">
                                <a
                                  href={getSafeHref(candidate.url)}
                                  target="_blank"
                                  rel="noopener noreferrer"
                                  className="block truncate font-body text-[12px] font-medium text-card-text no-underline hover:underline"
                                >
                                  {candidate.name}
                                </a>
                                <div className="truncate text-[10px] text-text-muted">
                                  {candidate.folderName} · {formatAddedDate(candidate.dateAdded)} ·
                                  0 visits in 90d
                                </div>
                              </div>
                            </div>

                            <div className="flex shrink-0 items-center gap-[5px]">
                              <button
                                type="button"
                                onClick={() => keepBookmark(candidate.id)}
                                className="cursor-pointer rounded-[4px] border border-card-border bg-card-bg px-[8px] py-[3px] text-[11px] font-medium text-card-text hover:border-accent hover:bg-item-hover-bg hover:text-item-hover-text"
                              >
                                Keep
                              </button>
                              <button
                                type="button"
                                onClick={() => void removeBookmark(candidate)}
                                className="cursor-pointer rounded-[4px] border border-card-border bg-header-bg px-[8px] py-[3px] text-[11px] font-semibold text-card-text hover:border-danger-border hover:bg-danger-bg hover:text-danger-text"
                              >
                                Remove
                              </button>
                            </div>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>

                  {/* Modal Footer */}
                  <footer className="flex items-center justify-between gap-[8px] border-t border-card-border bg-header-bg/60 px-[14px] py-[8px] text-[10px] text-text-muted">
                    <span>
                      Local 90-day Chrome history · bookmarks added under 30d are excluded
                    </span>
                    <button
                      type="button"
                      onClick={() => void revokeHistoryPermission()}
                      className="cursor-pointer border-0 bg-transparent p-0 text-[10px] text-text-muted underline hover:text-card-text"
                    >
                      Disable history access
                    </button>
                  </footer>
                </>
              )}
            </div>
          </div>,
          document.body,
        )}
    </>
  );
}
