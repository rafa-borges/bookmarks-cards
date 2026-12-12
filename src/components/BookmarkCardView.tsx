import { useRef } from 'react';
import type { OpenTabTarget } from '../helpers/open-tabs.ts';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import { CardHeader } from './CardHeader.tsx';
import { CardItems } from './CardItems.tsx';
import { CollapsedCardPreview } from './CollapsedCardPreview.tsx';

interface BookmarkCardViewProps {
  card: BookmarkCard;
  isVisible: boolean;
  onToggle: () => void;
  onClick: () => void;
  unusedBookmarkIds?: ReadonlySet<string>;
  openTabsByUrl?: ReadonlyMap<string, OpenTabTarget>;
  onSwitchToTab?: (target: OpenTabTarget, fallbackUrl: string) => void | Promise<void>;
}

export function BookmarkCardView({
  card,
  isVisible,
  onToggle,
  onClick,
  unusedBookmarkIds,
  openTabsByUrl,
  onSwitchToTab,
}: BookmarkCardViewProps) {
  const cardRef = useRef<HTMLElement>(null);

  return (
    <section
      ref={cardRef}
      className="mb-[8px] flex min-w-[250px] max-w-[500px] break-inside-avoid flex-col rounded-[6px] border border-card-border bg-card-bg"
    >
      <CardHeader card={card} isVisible={isVisible} onToggle={onToggle} onClick={onClick} />
      {isVisible ? (
        <CardItems
          items={card.items}
          unusedBookmarkIds={unusedBookmarkIds}
          openTabsByUrl={openTabsByUrl}
          onSwitchToTab={onSwitchToTab}
        />
      ) : (
        <CollapsedCardPreview
          cardName={card.name}
          items={card.items}
          cardRef={cardRef}
          unusedBookmarkIds={unusedBookmarkIds}
          openTabsByUrl={openTabsByUrl}
          onSwitchToTab={onSwitchToTab}
        />
      )}
    </section>
  );
}
