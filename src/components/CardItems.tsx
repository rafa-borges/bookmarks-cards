import type { MouseEvent } from 'react';
import { findOpenTabForUrl, type OpenTabTarget } from '../helpers/open-tabs.ts';
import type { BookmarkCardItem } from '../types/BookmarkCards.ts';
import { OpenTabIndicator } from './OpenTabIndicator.tsx';

interface CardItemsProps {
  items: readonly BookmarkCardItem[];
  unusedBookmarkIds?: ReadonlySet<string>;
  openTabsByUrl?: ReadonlyMap<string, OpenTabTarget>;
  onSwitchToTab?: (
    target: OpenTabTarget,
    fallbackUrl: string,
    title?: string,
  ) => void | Promise<void>;
  onOpenLink?: (url: string, title: string) => boolean | undefined;
}

export function CardItems({
  items,
  unusedBookmarkIds,
  openTabsByUrl,
  onSwitchToTab,
  onOpenLink,
}: CardItemsProps) {
  return (
    <div className="m-[3px] flex flex-col">
      {items.map((item) => {
        const isUnused = unusedBookmarkIds?.has(item.id) ?? false;
        const openTab = findOpenTabForUrl(item.url, openTabsByUrl);
        const title = openTab
          ? item.tooltip
            ? `Already open — click to switch tab · ${item.tooltip}`
            : 'Already open — click to switch tab'
          : (item.tooltip ?? (isUnused ? 'No visits in 90 days' : undefined));

        const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
          if (
            event.button === 0 &&
            !event.metaKey &&
            !event.ctrlKey &&
            !event.shiftKey &&
            !event.altKey
          ) {
            if (openTab && onSwitchToTab) {
              event.preventDefault();
              void onSwitchToTab(openTab, item.url, item.name);
            } else if (onOpenLink && onOpenLink(item.url, item.name) !== false) {
              event.preventDefault();
            }
          }
        };

        return (
          <a
            key={item.id}
            href={item.url}
            title={title}
            data-unused={isUnused ? 'true' : undefined}
            data-open-tab={openTab ? 'true' : undefined}
            onClick={handleClick}
            className={`group relative m-[2px] cursor-pointer bg-card-bg py-0 pr-[6px] pl-[8px] font-body text-[length:var(--size-item)] leading-[var(--leading-item)] [font-weight:var(--weight-item)] tracking-[var(--tracking-item)] text-card-text no-underline transition-opacity hover:rounded-[4px] hover:bg-item-hover-bg hover:text-item-hover-text ${
              item.badge ? 'flex items-baseline justify-between gap-[6px]' : 'block'
            } ${isUnused ? 'opacity-45 hover:opacity-100' : ''}`}
          >
            {item.badge ? (
              <>
                <span className="min-w-0 flex-1">
                  {item.icon && (
                    <img
                      src={item.icon}
                      alt=""
                      className="-mt-[2px] mr-[6px] inline h-[16px] w-[16px] align-middle"
                    />
                  )}
                  {item.name}
                </span>
                <span
                  aria-hidden="true"
                  data-item-badge="true"
                  className={`shrink-0 text-[10px] leading-none text-text-muted tabular-nums transition-opacity group-hover:text-item-hover-text/80 ${
                    openTab ? 'group-hover:opacity-0 group-focus-visible:opacity-0' : ''
                  }`}
                >
                  {item.badge}
                </span>
              </>
            ) : (
              <>
                {item.icon && (
                  <img
                    src={item.icon}
                    alt=""
                    className="-mt-[2px] mr-[6px] inline h-[16px] w-[16px] align-middle"
                  />
                )}
                {item.name}
              </>
            )}
            {openTab && <OpenTabIndicator bgClassName="bg-item-hover-bg" />}
          </a>
        );
      })}
    </div>
  );
}
