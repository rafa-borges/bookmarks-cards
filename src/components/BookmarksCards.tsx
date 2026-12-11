import './BookmarksCards.css';

import { useEffect, useRef, useState } from 'react';
import { Card, Image, ListGroup, OverlayTrigger } from 'react-bootstrap';
import type { BookmarkCard, BookmarkCardItem } from '../types/BookmarkCards.ts';

interface BookmarksCardsProps {
  cards: BookmarkCard[];
  onCardClick: (card: BookmarkCard) => void | Promise<void>;
}

interface CardHeaderProps {
  card: BookmarkCard;
  isVisible: boolean;
  onToggle: () => void;
  onClick: () => void;
}

function CardHeader({ card, isVisible, onToggle, onClick }: CardHeaderProps) {
  return (
    <Card.Header>
      {card.isNested && (
        <button
          type="button"
          className="card-header-button card-header-toggle"
          onClick={onToggle}
          aria-expanded={isVisible}
          aria-label={`${isVisible ? 'Collapse' : 'Expand'} ${card.name}`}
        >
          {isVisible ? '➖' : '➕'}
        </button>
      )}
      <button type="button" className="card-header-button" onClick={onClick}>
        {card.name}
      </button>
    </Card.Header>
  );
}

interface CardItemsProps {
  items: readonly BookmarkCardItem[];
}

function CardItems({ items }: CardItemsProps) {
  return (
    <ListGroup>
      {items.map((item) => (
        <ListGroup.Item key={item.id} action href={item.url} className="standard-link">
          {item.icon && <Image src={item.icon} alt="" className="item-icon" />}
          {item.name}
        </ListGroup.Item>
      ))}
    </ListGroup>
  );
}

interface HiddenCardContentProps {
  cardId: string;
  items: readonly BookmarkCardItem[];
  width: number | null;
}

function HiddenCardContent({ cardId, items, width }: HiddenCardContentProps) {
  return (
    <OverlayTrigger
      trigger={['hover', 'click']}
      placement="bottom"
      delay={{ show: 500, hide: 2500 }}
      overlay={
        <Card
          key={`ovl-${cardId}`}
          body={false}
          style={{ width: width ?? 'auto' }}
          className="card-as-overlay"
        >
          <CardItems items={items} />
        </Card>
      }
    >
      <ListGroup>
        <ListGroup.Item className="standard-link">
          {items.map(
            (item) =>
              item.icon && <Image key={item.id} src={item.icon} alt="" className="item-icon" />,
          )}
        </ListGroup.Item>
      </ListGroup>
    </OverlayTrigger>
  );
}

function BookmarksCards({ cards, onCardClick }: BookmarksCardsProps) {
  const keyCards = cards.slice(0, 1);
  const standardCards = cards.slice(1);

  const [expandedCards, setExpandedCards] = useState<Record<string, boolean>>(() =>
    Object.fromEntries(standardCards.map((card) => [card.id, !card.isNested])),
  );
  const [cardWidth, setCardWidth] = useState<number | null>(null);
  const firstStandardCardRef = useRef<HTMLDivElement>(null);

  const toggleVisibility = (cardId: string, currentlyVisible: boolean) => {
    setExpandedCards((prevState) => ({
      ...prevState,
      [cardId]: !currentlyVisible,
    }));
  };

  useEffect(() => {
    const element = firstStandardCardRef.current;
    if (!element) {
      return;
    }

    const updateWidth = () => {
      setCardWidth(element.offsetWidth);
    };
    updateWidth();

    if (typeof ResizeObserver === 'undefined') {
      return;
    }

    const observer = new ResizeObserver(updateWidth);
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  return (
    <div>
      {keyCards.map((card) => (
        <Card key={`key-${card.id}`} className="key-link">
          <ListGroup horizontal>
            {card.items.map((item) => (
              <ListGroup.Item key={item.id} action href={item.url} className="flex-fill key-link">
                {item.icon && <Image src={item.icon} alt="" className="item-icon" />}
                {item.name}
              </ListGroup.Item>
            ))}
          </ListGroup>
        </Card>
      ))}
      <div style={{ margin: '10px' }} />

      <div className="card-container">
        {standardCards.map((card, index) => {
          const isVisible = expandedCards[card.id] ?? !card.isNested;

          return (
            <Card
              key={`std-${card.id}`}
              body={false}
              ref={index === 0 ? firstStandardCardRef : undefined}
            >
              <CardHeader
                card={card}
                isVisible={isVisible}
                onToggle={() => toggleVisibility(card.id, isVisible)}
                onClick={() => void onCardClick(card)}
              />
              {isVisible ? (
                <CardItems items={card.items} />
              ) : (
                <HiddenCardContent cardId={card.id} items={card.items} width={cardWidth} />
              )}
            </Card>
          );
        })}
      </div>
    </div>
  );
}

export default BookmarksCards;
