import {
  type KeyboardEvent as ReactKeyboardEvent,
  type MouseEvent as ReactMouseEvent,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import {
  buildSearchIndex,
  type SearchableBookmark,
  searchBookmarks,
} from '../helpers/bookmark-search.ts';
import type { SearchIconPosition } from '../helpers/extension-settings.ts';
import { getSafeHref, handleBookmarkLinkClick } from '../helpers/link-click.ts';
import { findOpenTabForUrl, type OpenTabTarget } from '../helpers/open-tabs.ts';
import type { OpenLinkOptions } from '../platform/types.ts';
import type { BookmarkSpace } from '../types/BookmarkCards.ts';

interface BookmarkSearchProps {
  spaces: readonly BookmarkSpace[];
  openTabsByUrl?: ReadonlyMap<string, OpenTabTarget>;
  onSwitchToTab?: (
    target: OpenTabTarget,
    fallbackUrl: string,
    title?: string,
  ) => void | Promise<void>;
  onOpenLink?: (url: string, options?: OpenLinkOptions) => void | Promise<void>;
  onPlainLinkClick?: (url: string, title: string) => boolean | undefined;
  position?: SearchIconPosition;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') {
    return false;
  }
  const platform =
    (navigator as Navigator & { userAgentData?: { platform?: string } }).userAgentData?.platform ??
    navigator.platform ??
    navigator.userAgent;
  return /mac|iphone|ipad|ipod/i.test(platform);
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  const contentEditable = target.getAttribute('contenteditable');
  return (
    tagName === 'INPUT' ||
    tagName === 'TEXTAREA' ||
    tagName === 'SELECT' ||
    target.isContentEditable ||
    contentEditable === '' ||
    contentEditable === 'true'
  );
}

function hasOpenOverlay(): boolean {
  return Boolean(document.querySelector('[role="dialog"], [role="menu"]'));
}

function SearchIcon({ size = 15 }: { size?: number }) {
  return (
    <svg
      aria-hidden="true"
      width={size}
      height={size}
      viewBox="0 0 16 16"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      <circle cx="7" cy="7" r="4.75" />
      <path d="M10.5 10.5L14 14" />
    </svg>
  );
}

function OpenTabArrowIcon() {
  return (
    <svg
      aria-hidden="true"
      width="11"
      height="11"
      viewBox="0 0 12 12"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      className="shrink-0"
    >
      <path d="M4.5 2.5h5v5" />
      <path d="M9.5 2.5L2.5 9.5" />
    </svg>
  );
}

export function BookmarkSearch({
  spaces,
  openTabsByUrl,
  onSwitchToTab,
  onOpenLink,
  onPlainLinkClick,
  position = 'right',
  isOpen: controlledIsOpen,
  onOpenChange,
}: BookmarkSearchProps) {
  const [uncontrolledIsOpen, setUncontrolledIsOpen] = useState(false);
  const isOpen = controlledIsOpen ?? uncontrolledIsOpen;
  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const resultRefs = useRef<Array<HTMLAnchorElement | null>>([]);
  const lastPointerPositionRef = useRef<{ x: number; y: number } | null>(null);

  const setIsOpen = useCallback(
    (nextOpen: boolean) => {
      if (!nextOpen) {
        setQuery('');
        setActiveIndex(0);
        lastPointerPositionRef.current = null;
      }
      if (controlledIsOpen === undefined) {
        setUncontrolledIsOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
    },
    [controlledIsOpen, onOpenChange],
  );

  const closeSearch = useCallback(
    (restoreFocus = false) => {
      setIsOpen(false);
      if (restoreFocus) {
        triggerRef.current?.focus();
      }
    },
    [setIsOpen],
  );

  const searchIndex = useMemo(() => buildSearchIndex(spaces), [spaces]);
  const trimmedQuery = query.trim();
  const { results, totalMatches } = useMemo(
    () => searchBookmarks(searchIndex, query),
    [searchIndex, query],
  );

  const safeActiveIndex = results.length > 0 ? Math.min(activeIndex, results.length - 1) : -1;

  // Focus input on open and reset state if closed externally
  useEffect(() => {
    if (isOpen) {
      inputRef.current?.focus();
    } else {
      setQuery('');
      setActiveIndex(0);
      lastPointerPositionRef.current = null;
    }
  }, [isOpen]);

  // Keep keyboard-selected result scrolled into view
  useEffect(() => {
    if (!isOpen || safeActiveIndex < 0) {
      return;
    }
    resultRefs.current[safeActiveIndex]?.scrollIntoView?.({ block: 'nearest' });
  }, [isOpen, safeActiveIndex]);

  // Global keyboard shortcuts to open (`/` and `Cmd/Ctrl+K`) and close (`Escape`)
  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.defaultPrevented) {
        return;
      }

      if (isOpen) {
        if (event.key === 'Escape') {
          event.preventDefault();
          closeSearch(true);
        }
        return;
      }

      if (hasOpenOverlay()) {
        return;
      }

      const isSlashTrigger =
        event.key === '/' &&
        !event.metaKey &&
        !event.ctrlKey &&
        !event.altKey &&
        !isEditableTarget(event.target);

      const isModKTrigger =
        event.key.toLowerCase() === 'k' &&
        (event.metaKey || event.ctrlKey) &&
        !event.altKey &&
        !event.shiftKey;

      if (isSlashTrigger || isModKTrigger) {
        event.preventDefault();
        setIsOpen(true);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, closeSearch, setIsOpen]);

  // Close on click outside the search container
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        closeSearch(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    return () => document.removeEventListener('mousedown', handlePointerDown);
  }, [isOpen, closeSearch]);

  const activateResult = useCallback(
    (result: SearchableBookmark, openInNewTab: boolean) => {
      if (openInNewTab) {
        closeSearch(false);
        if (onOpenLink) {
          void onOpenLink(result.url, { newTab: true, title: result.name });
        } else {
          window.open(result.url, '_blank', 'noopener,noreferrer');
        }
        return;
      }

      const openTab = findOpenTabForUrl(result.url, openTabsByUrl);
      if (openTab && onSwitchToTab) {
        closeSearch(false);
        void onSwitchToTab(openTab, result.url, result.name);
        return;
      }

      closeSearch(false);
      if (onOpenLink) {
        void onOpenLink(result.url, { newTab: false, title: result.name });
      } else {
        window.location.assign(result.url);
      }
    },
    [closeSearch, onOpenLink, onSwitchToTab, openTabsByUrl],
  );

  const handleQueryChange = (nextQuery: string) => {
    setQuery(nextQuery);
    setActiveIndex(0);
  };

  const handleInputKeyDown = (event: ReactKeyboardEvent<HTMLInputElement>) => {
    if (event.key === 'ArrowDown') {
      if (results.length > 0) {
        event.preventDefault();
        setActiveIndex((prev) => (Math.min(prev, results.length - 1) + 1) % results.length);
      }
      return;
    }

    if (event.key === 'ArrowUp') {
      if (results.length > 0) {
        event.preventDefault();
        setActiveIndex(
          (prev) => (Math.min(prev, results.length - 1) - 1 + results.length) % results.length,
        );
      }
      return;
    }

    if (event.key === 'Enter' && safeActiveIndex >= 0) {
      const activeResult = results[safeActiveIndex];
      if (activeResult) {
        event.preventDefault();
        activateResult(activeResult, event.metaKey || event.ctrlKey);
      }
    }
  };

  const handleResultKeyDown = (event: ReactKeyboardEvent<HTMLAnchorElement>, index: number) => {
    if (results.length === 0) {
      return;
    }

    if (event.key === 'ArrowDown') {
      event.preventDefault();
      const nextIndex = (index + 1) % results.length;
      setActiveIndex(nextIndex);
      resultRefs.current[nextIndex]?.focus();
      return;
    }

    if (event.key === 'ArrowUp') {
      event.preventDefault();
      const prevIndex = (index - 1 + results.length) % results.length;
      setActiveIndex(prevIndex);
      resultRefs.current[prevIndex]?.focus();
    }
  };

  const handleResultMouseMove = (event: ReactMouseEvent<HTMLAnchorElement>, index: number) => {
    const last = lastPointerPositionRef.current;
    if (last && last.x === event.clientX && last.y === event.clientY) {
      return;
    }
    lastPointerPositionRef.current = { x: event.clientX, y: event.clientY };
    setActiveIndex(index);
  };

  const handleResultClick = (
    event: ReactMouseEvent<HTMLAnchorElement>,
    result: SearchableBookmark,
    openTab: OpenTabTarget | undefined,
  ) => {
    handleBookmarkLinkClick({
      event,
      url: result.url,
      title: result.name,
      openTab,
      onSwitchToTab,
      onOpenLink: onPlainLinkClick,
      onBeforeNavigate: () => closeSearch(false),
    });
  };

  const shortcutHint = isMacPlatform() ? '/ or ⌘K' : '/ or Ctrl+K';
  const triggerLabel = `Search bookmarks (${shortcutHint})`;

  return (
    <div ref={containerRef} className="relative flex items-stretch">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={triggerLabel}
        title={triggerLabel}
        className={`inline-flex h-full min-h-[36px] min-w-[36px] cursor-pointer items-center justify-center rounded-[6px] border transition-colors focus-visible:border-accent focus-visible:outline-none ${
          isOpen
            ? 'border-accent bg-item-hover-bg text-item-hover-text'
            : 'border-card-border bg-card-bg text-card-text hover:border-accent hover:bg-item-hover-bg hover:text-item-hover-text'
        }`}
      >
        <SearchIcon size={15} />
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Search bookmarks"
          className={`absolute top-full ${position === 'left' ? 'left-0' : 'right-0'} z-50 mt-[6px] w-[560px] max-w-[calc(100vw-30px)] rounded-[6px] border-2 border-accent bg-card-bg p-[8px] text-card-text shadow-lg`}
        >
          <div className="flex items-center gap-[6px] border-b border-card-border pb-[6px]">
            <span className="inline-flex text-text-muted">
              <SearchIcon size={14} />
            </span>
            <input
              ref={inputRef}
              id="bookmark-search-input"
              name="bookmark-search"
              type="search"
              value={query}
              onChange={(event) => handleQueryChange(event.target.value)}
              onKeyDown={handleInputKeyDown}
              placeholder="Search bookmarks…"
              aria-label="Search bookmarks"
              autoComplete="off"
              spellCheck={false}
              className="min-w-0 flex-1 border-0 bg-transparent font-body text-[12.5px] leading-[18px] text-card-text placeholder:text-text-muted focus:outline-none [&::-webkit-search-cancel-button]:hidden"
            />
            <button
              type="button"
              onClick={() => closeSearch(true)}
              aria-label="Close search"
              className="inline-flex h-[20px] w-[20px] shrink-0 cursor-pointer items-center justify-center rounded-[4px] border-0 bg-transparent p-0 text-[14px] leading-none text-text-muted transition-colors hover:bg-item-hover-bg hover:text-item-hover-text"
            >
              ×
            </button>
          </div>

          {trimmedQuery === '' ? (
            <div className="px-[6px] pt-[10px] pb-[4px] text-center">
              <p className="m-0 text-[11.5px] leading-[16px] text-text-muted">
                Type to search bookmarks across all spaces…
              </p>
              <p className="mt-[4px] mb-0 text-[10px] leading-[14px] text-text-muted">
                ↑↓ navigate · ↵ open · Esc close
              </p>
            </div>
          ) : results.length === 0 ? (
            <div className="px-[6px] py-[12px] text-center text-[11.5px] leading-[16px] text-text-muted">
              No bookmarks match “{trimmedQuery}”
            </div>
          ) : (
            <>
              <ul className="m-0 mt-[6px] flex max-h-[calc(100vh-140px)] list-none flex-col gap-[2px] overflow-x-hidden overflow-y-auto p-0">
                {results.map((result, index) => {
                  const isActive = index === safeActiveIndex;
                  const openTab = findOpenTabForUrl(result.url, openTabsByUrl);

                  return (
                    <li key={`${result.spaceId}-${result.cardId}-${result.id}`}>
                      <a
                        ref={(node) => {
                          resultRefs.current[index] = node;
                        }}
                        href={getSafeHref(result.url)}
                        title={openTab ? 'Already open — click to switch tab' : result.url}
                        data-active={isActive ? 'true' : undefined}
                        data-open-tab={openTab ? 'true' : undefined}
                        onFocus={() => setActiveIndex(index)}
                        onKeyDown={(event) => handleResultKeyDown(event, index)}
                        onMouseMove={(event) => handleResultMouseMove(event, index)}
                        onClick={(event) => handleResultClick(event, result, openTab)}
                        className={`flex items-center gap-[6px] rounded-[4px] px-[7px] py-[5px] no-underline transition-colors focus:outline-none ${
                          isActive
                            ? 'bg-item-hover-bg text-item-hover-text'
                            : 'bg-card-bg text-card-text'
                        }`}
                      >
                        {result.icon && (
                          <img src={result.icon} alt="" className="h-[16px] w-[16px] shrink-0" />
                        )}
                        <span className="min-w-0 flex-1 truncate font-body text-[length:var(--size-item)] leading-[var(--leading-item)] [font-weight:var(--weight-item)] tracking-[var(--tracking-item)]">
                          {result.name}
                        </span>
                        <span
                          data-card-group="true"
                          title={result.cardName}
                          className={`max-w-[160px] shrink-0 truncate rounded-[3px] border px-[5px] py-[1px] text-[10px] leading-[14px] ${
                            isActive
                              ? 'border-current/25 text-item-hover-text'
                              : 'border-card-border bg-page-bg text-text-muted'
                          }`}
                        >
                          {result.cardName}
                        </span>
                        {!result.isMainSpace && (
                          <span
                            data-space-badge="true"
                            title={result.spaceName}
                            className="max-w-[110px] shrink-0 truncate rounded-[3px] bg-header-bg px-[5px] py-[1px] font-heading text-[9px] leading-[13px] font-semibold text-header-text"
                          >
                            {result.spaceName}
                          </span>
                        )}
                        {openTab && (
                          <span
                            aria-hidden="true"
                            data-open-tab-indicator="true"
                            className={`inline-flex shrink-0 items-center ${
                              isActive ? 'text-item-hover-text' : 'text-text-muted'
                            }`}
                          >
                            <OpenTabArrowIcon />
                          </span>
                        )}
                      </a>
                    </li>
                  );
                })}
              </ul>

              {totalMatches > results.length && (
                <div className="mt-[6px] border-t border-card-border pt-[5px] text-right text-[10px] leading-[14px] text-text-muted">
                  Showing {results.length} of {totalMatches} results
                </div>
              )}
            </>
          )}
        </div>
      )}
    </div>
  );
}
