import type { BookmarkCard } from '../types/BookmarkCards.ts';

interface CardHeaderProps {
  card: BookmarkCard;
  isVisible: boolean;
  onToggle: () => void;
  onClick: () => void;
}

export function CardHeader({ card, isVisible, onToggle, onClick }: CardHeaderProps) {
  return (
    <header className="flex cursor-pointer items-center rounded-t-[5px] border-b border-card-border bg-header-bg py-[6px] pr-[6px] pl-[10px] font-heading text-[length:var(--size-header)] leading-[var(--leading-header)] [font-weight:var(--weight-header)] tracking-[var(--tracking-heading)] text-header-text hover:bg-header-hover-bg hover:text-header-hover-text">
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
