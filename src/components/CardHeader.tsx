import type { BookmarkCard } from '../types/BookmarkCards.ts';

interface CardHeaderProps {
  card: BookmarkCard;
  isVisible: boolean;
  onToggle: () => void;
  onClick: () => void;
}

export function CardHeader({ card, isVisible, onToggle, onClick }: CardHeaderProps) {
  return (
    <header className="flex cursor-pointer items-center rounded-t-[5px] border-b border-card-border bg-header-bg py-[6px] pr-[6px] pl-[10px] text-[14px] leading-[21px] font-bold text-accent hover:bg-accent hover:text-highlight">
      {card.isNested && (
        <button
          type="button"
          className="relative top-[1.5px] mr-[5px] inline-flex shrink-0 cursor-pointer items-center border-0 bg-transparent p-0 text-left leading-none text-inherit"
          onClick={onToggle}
          aria-expanded={isVisible}
          aria-label={`${isVisible ? 'Collapse' : 'Expand'} ${card.name}`}
        >
          {isVisible ? '➖' : '➕'}
        </button>
      )}
      <button
        type="button"
        className="inline cursor-pointer border-0 bg-transparent p-0 text-left text-inherit"
        onClick={onClick}
      >
        {card.name}
      </button>
    </header>
  );
}
