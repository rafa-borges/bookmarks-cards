import type { MouseEvent } from 'react';
import { findOpenTabForUrl, type OpenTabTarget } from '../helpers/open-tabs.ts';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import { OpenTabIndicator } from './OpenTabIndicator.tsx';

interface KeyLinksBarProps {
  card: BookmarkCard;
  unusedBookmarkIds?: ReadonlySet<string>;
  openTabsByUrl?: ReadonlyMap<string, OpenTabTarget>;
  onSwitchToTab?: (
    target: OpenTabTarget,
    fallbackUrl: string,
    title?: string,
  ) => void | Promise<void>;
  onOpenLink?: (url: string, title: string) => boolean | undefined;
  className?: string;
}

export function KeyLinksBar({
  card,
  unusedBookmarkIds,
  openTabsByUrl,
  onSwitchToTab,
  onOpenLink,
  className,
}: KeyLinksBarProps) {
  return (
    <section
      aria-label={card.name}
      className={`${className ?? 'mb-[8px]'} flex flex-col rounded-[6px] border border-card-border bg-highlight`}
    >
      <div className="m-[3px] flex flex-row">
        {card.items.map((item) => {
          const isUnused = unusedBookmarkIds?.has(item.id) ?? false;
          const openTab = findOpenTabForUrl(item.url, openTabsByUrl);
          const title = openTab
            ? 'Already open — click to switch tab'
            : isUnused
              ? 'No visits in 90 days'
              : undefined;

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
              className={`group relative m-[2px] block min-h-[24px] flex-auto cursor-pointer bg-highlight py-0 pr-[6px] pl-[8px] text-center font-heading text-[length:var(--size-key)] leading-[var(--leading-key)] [font-weight:var(--weight-key)] tracking-[var(--tracking-heading)] text-key-text no-underline transition-opacity hover:rounded-[4px] hover:bg-key-hover-bg hover:text-key-hover-text ${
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
              {openTab && <OpenTabIndicator bgClassName="bg-key-hover-bg" />}
            </a>
          );
        })}
      </div>
    </section>
  );
}
