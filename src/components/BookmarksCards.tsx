import { useState } from 'react';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import { BookmarkCardView } from './BookmarkCardView.tsx';
import { KeyLinksBar } from './KeyLinksBar.tsx';

interface BookmarksCardsProps {
  cards: BookmarkCard[];
  onCardClick: (card: BookmarkCard) => void | Promise<void>;
}

function BookmarksCards({ cards, onCardClick }: BookmarksCardsProps) {
  const keyCards = cards.slice(0, 1);
  const standardCards = cards.slice(1);

  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(standardCards.map((card) => [card.id, !card.isNested])),
  );

  const toggleVisibility = (cardId: string, currentlyVisible: boolean) => {
    setExpandedCards((prevState) => ({
      ...prevState,
      [cardId]: !currentlyVisible,
    }));
  };

  return (
    <div>
      {keyCards.map((card) => (
        <KeyLinksBar key={`key-${card.id}`} card={card} />
      ))}
      <div className="m-[10px]" />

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
            />
          );
        })}
      </div>
    </div>
  );
}

export default BookmarksCards;
