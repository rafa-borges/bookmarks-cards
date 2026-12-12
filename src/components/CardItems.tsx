import type { MouseEvent } from 'react';
import { findOpenTabForUrl, type OpenTabTarget } from '../helpers/open-tabs.ts';
import type { BookmarkCardItem } from '../types/BookmarkCards.ts';
import { OpenTabIndicator } from './OpenTabIndicator.tsx';

interface CardItemsProps {
  items: readonly BookmarkCardItem[];
  unusedBookmarkIds?: ReadonlySet<string>;
  openTabsByUrl?: ReadonlyMap<string, OpenTabTarget>;
  onSwitchToTab?: (target: OpenTabTarget, fallbackUrl: string) => void | Promise<void>;
}

export function CardItems({
  items,
  unusedBookmarkIds,
  openTabsByUrl,
  onSwitchToTab,
}: CardItemsProps) {
  return (
    <div className="m-[3px] flex flex-col">
      {items.map((item) => {
        const isUnused = unusedBookmarkIds?.has(item.id) ?? false;
        const openTab = findOpenTabForUrl(item.url, openTabsByUrl);
        const title = openTab
          ? 'Already open — click to switch tab'
          : isUnused
            ? 'No visits in 90 days'
            : undefined;

        const handleClick = (event: MouseEvent<HTMLAnchorElement>) => {
          if (
            openTab &&
            onSwitchToTab &&
            event.button === 0 &&
            !event.metaKey &&
            !event.ctrlKey &&
            !event.shiftKey &&
            !event.altKey
          ) {
            event.preventDefault();
            void onSwitchToTab(openTab, item.url);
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
            className={`group relative m-[2px] block cursor-pointer bg-card-bg py-0 pr-[6px] pl-[8px] font-body text-[length:var(--size-item)] leading-[var(--leading-item)] [font-weight:var(--weight-item)] tracking-[var(--tracking-item)] text-card-text no-underline transition-opacity hover:rounded-[4px] hover:bg-item-hover-bg hover:text-item-hover-text ${
              isUnused ? 'opacity-45 hover:opacity-100' : ''
            }`}
          >
            {item.icon && (
              <img
                src={item.icon}
                alt=""
                className="-mt-[2px] mr-[6px] inline h-[16px] w-[16px] align-middle"
              />
            )}
            {item.name}
            {openTab && <OpenTabIndicator bgClassName="bg-item-hover-bg" />}
          </a>
        );
      })}
    </div>
  );
}
