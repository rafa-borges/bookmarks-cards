import { type ReactNode, useState } from 'react';
import type { SearchIconPosition } from '../helpers/extension-settings.ts';
import type { OpenTabTarget } from '../helpers/open-tabs.ts';
import type { SpaceSlideDirection } from '../hooks/useSpaceNavigation.ts';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import { BookmarkCardView } from './BookmarkCardView.tsx';
import { KeyLinksBar } from './KeyLinksBar.tsx';

interface BookmarksCardsProps {
  cards: readonly BookmarkCard[];
  onCardClick: (card: BookmarkCard) => void | Promise<void>;
  keyLinksCard?: BookmarkCard | null;
  isSecondarySpace?: boolean;
  spaceId?: string;
  spaceName?: string;
  slideDirection?: SpaceSlideDirection;
  unusedBookmarkIds?: ReadonlySet<string>;
  openTabsByUrl?: ReadonlyMap<string, OpenTabTarget>;
  onSwitchToTab?: (
    target: OpenTabTarget,
    fallbackUrl: string,
    title?: string,
  ) => void | Promise<void>;
  onOpenLink?: (url: string, title: string) => boolean | undefined;
  searchSlot?: ReactNode;
  searchPosition?: SearchIconPosition;
}

function BookmarksCards({
  cards,
  onCardClick,
  keyLinksCard,
  isSecondarySpace = false,
  spaceId = 'main',
  spaceName,
  slideDirection = 'none',
  unusedBookmarkIds,
  openTabsByUrl,
  onSwitchToTab,
  onOpenLink,
  searchSlot,
  searchPosition = 'right',
}: BookmarksCardsProps) {
  const resolvedKeyCard =
    keyLinksCard === undefined ? (cards[0] && !cards[0].isVirtual ? cards[0] : null) : keyLinksCard;
  const standardCards = isSecondarySpace
    ? cards
    : resolvedKeyCard && cards[0]?.id === resolvedKeyCard.id
      ? cards.slice(1)
      : cards;

  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>({});

  const toggleVisibility = (cardId: string, currentlyVisible: boolean) => {
    setExpandedCards((prevState) => ({
      ...prevState,
      [cardId]: !currentlyVisible,
    }));
  };

  const slideClassName =
    slideDirection === 'next'
      ? 'space-slide-next'
      : slideDirection === 'prev'
        ? 'space-slide-prev'
        : '';

  return (
    <div>
      {(resolvedKeyCard || searchSlot) && (
        <div className="mb-[8px] flex items-stretch gap-[8px]">
          {searchPosition === 'left' && searchSlot && (
            <div className="flex shrink-0">{searchSlot}</div>
          )}
          {resolvedKeyCard && (
            <KeyLinksBar
              key={`key-${resolvedKeyCard.id}`}
              card={resolvedKeyCard}
              unusedBookmarkIds={unusedBookmarkIds}
              openTabsByUrl={openTabsByUrl}
              onSwitchToTab={onSwitchToTab}
              onOpenLink={onOpenLink}
              className="min-w-0 flex-1"
            />
          )}
          {searchPosition === 'right' && searchSlot && (
            <div className={resolvedKeyCard ? 'flex shrink-0' : 'ml-auto flex shrink-0'}>
              {searchSlot}
            </div>
          )}
        </div>
      )}
      <div className="m-[10px]" />

      <div className="overflow-x-clip">
        <div key={spaceId} className={slideClassName}>
          {isSecondarySpace && standardCards.length === 0 ? (
            <section
              aria-label={`${spaceName ?? 'Space'} empty state`}
              className="mx-auto my-[32px] max-w-[460px] rounded-[6px] border border-card-border bg-card-bg px-[18px] py-[16px] text-center text-card-text"
            >
              <p className="m-0 font-heading text-[length:var(--size-header)] leading-[var(--leading-header)] [font-weight:var(--weight-header)] text-header-text">
                {spaceName} is empty
              </p>
              <p className="mt-[6px] mb-0 text-[length:var(--size-item)] leading-[var(--leading-item)] text-text-muted">
                Move bookmarks or folders into{' '}
                <span className="font-semibold text-card-text">[{spaceName}]</span> in Chrome’s
                Bookmark Manager to see them here.
              </p>
            </section>
          ) : (
            <div className="columns-1 gap-[12px] min-[530px]:columns-2 min-[800px]:columns-3 min-[1100px]:columns-4 min-[1400px]:columns-5 min-[1650px]:columns-6 min-[2000px]:columns-7 min-[2200px]:columns-8">
              {standardCards.map((card) => {
                const isVisible = expandedCards[card.id] ?? !card.isNested;

                return (
                  <BookmarkCardView
                    key={`std-${card.id}`}
                    card={card}
                    isVisible={isVisible}
                    onToggle={() => toggleVisibility(card.id, isVisible)}
                    onClick={() => void onCardClick(card)}
                    unusedBookmarkIds={unusedBookmarkIds}
                    openTabsByUrl={openTabsByUrl}
                    onSwitchToTab={onSwitchToTab}
                    onOpenLink={onOpenLink}
                  />
                );
              })}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export default BookmarksCards;
