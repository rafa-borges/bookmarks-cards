import { type RefObject, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import type { OpenTabTarget } from '../helpers/open-tabs.ts';
import type { BookmarkCardItem } from '../types/BookmarkCards.ts';
import { CardItems } from './CardItems.tsx';

const SHOW_DELAY_MS = 500;
const HIDE_DELAY_MS = 2500;
const OVERLAY_OFFSET_PX = 2;

interface CollapsedCardPreviewProps {
  cardName: string;
  items: readonly BookmarkCardItem[];
  cardRef: RefObject<HTMLElement | null>;
  unusedBookmarkIds?: ReadonlySet<string>;
  openTabsByUrl?: ReadonlyMap<string, OpenTabTarget>;
  onSwitchToTab?: (
    target: OpenTabTarget,
    fallbackUrl: string,
    title?: string,
  ) => void | Promise<void>;
  onOpenLink?: (url: string, title: string) => boolean | undefined;
}

interface OverlayPosition {
  top: number;
  left: number;
  width: number;
}

export function CollapsedCardPreview({
  cardName,
  items,
  cardRef,
  unusedBookmarkIds,
  openTabsByUrl,
  onSwitchToTab,
  onOpenLink,
}: CollapsedCardPreviewProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [position, setPosition] = useState<OverlayPosition | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const overlayRef = useRef<HTMLDivElement>(null);
  const showTimerRef = useRef<number | null>(null);
  const hideTimerRef = useRef<number | null>(null);

  const clearTimers = useCallback(() => {
    if (showTimerRef.current !== null) {
      window.clearTimeout(showTimerRef.current);
      showTimerRef.current = null;
    }
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
  }, []);

  const updatePosition = useCallback(() => {
    const anchor = cardRef.current ?? triggerRef.current;
    if (!anchor) {
      return;
    }

    const rect = anchor.getBoundingClientRect();
    setPosition({
      top: rect.bottom + window.scrollY + OVERLAY_OFFSET_PX,
      left: rect.left + window.scrollX,
      width: rect.width,
    });
  }, [cardRef]);

  const openOverlay = useCallback(() => {
    updatePosition();
    setIsOpen(true);
  }, [updatePosition]);

  const handleMouseEnter = () => {
    clearTimers();
    if (!isOpen) {
      showTimerRef.current = window.setTimeout(openOverlay, SHOW_DELAY_MS);
    }
  };

  const handleMouseLeave = () => {
    clearTimers();
    hideTimerRef.current = window.setTimeout(() => {
      setIsOpen(false);
    }, HIDE_DELAY_MS);
  };

  const handleClick = () => {
    clearTimers();
    if (isOpen) {
      setIsOpen(false);
    } else {
      openOverlay();
    }
  };

  useEffect(() => clearTimers, [clearTimers]);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        clearTimers();
        setIsOpen(false);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!triggerRef.current?.contains(target) && !overlayRef.current?.contains(target)) {
        clearTimers();
        setIsOpen(false);
      }
    };

    window.addEventListener('resize', updatePosition);
    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [clearTimers, isOpen, updatePosition]);

  return (
    <div className="m-[3px] flex flex-col">
      <button
        ref={triggerRef}
        type="button"
        aria-label={`Preview ${cardName} bookmarks`}
        aria-expanded={isOpen}
        onClick={handleClick}
        onMouseEnter={handleMouseEnter}
        onMouseLeave={handleMouseLeave}
        className="m-[2px] block min-h-[var(--leading-item)] cursor-pointer border-0 bg-card-bg py-0 pr-[6px] pl-[8px] text-left font-body text-[length:var(--size-item)] leading-[var(--leading-item)] [font-weight:var(--weight-item)] tracking-[var(--tracking-item)] text-card-text hover:rounded-[4px] hover:bg-item-hover-bg hover:text-item-hover-text"
      >
        {items.map((item) => {
          if (!item.icon) {
            return null;
          }
          const isUnused = unusedBookmarkIds?.has(item.id) ?? false;
          return (
            <img
              key={item.id}
              src={item.icon}
              alt=""
              className={`-mt-[2px] mr-[6px] inline h-[16px] w-[16px] align-middle ${
                isUnused ? 'opacity-40' : ''
              }`}
            />
          );
        })}
      </button>

      {isOpen &&
        position &&
        createPortal(
          <div
            ref={overlayRef}
            role="dialog"
            aria-label={`${cardName} bookmarks preview`}
            onMouseEnter={handleMouseEnter}
            onMouseLeave={handleMouseLeave}
            style={{
              top: position.top,
              left: position.left,
              width: position.width,
            }}
            className="absolute z-50 flex flex-col rounded-[6px] border-2 border-accent bg-card-bg"
          >
            <CardItems
              items={items}
              unusedBookmarkIds={unusedBookmarkIds}
              openTabsByUrl={openTabsByUrl}
              onSwitchToTab={onSwitchToTab}
              onOpenLink={onOpenLink}
            />
          </div>,
          document.body,
        )}
    </div>
  );
}
