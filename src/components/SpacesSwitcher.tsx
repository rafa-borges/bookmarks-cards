import { type KeyboardEvent as ReactKeyboardEvent, useRef } from 'react';
import type { BookmarkSpace } from '../types/BookmarkCards.ts';

interface SpacesSwitcherProps {
  spaces: readonly BookmarkSpace[];
  activeSpaceId: string;
  onSelectSpace: (spaceId: string) => void;
}

export function SpacesSwitcher({ spaces, activeSpaceId, onSelectSpace }: SpacesSwitcherProps) {
  const tabRefs = useRef<Array<HTMLButtonElement | null>>([]);

  if (spaces.length <= 1) {
    return null;
  }

  const handleTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % spaces.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + spaces.length) % spaces.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = spaces.length - 1;
    }

    if (nextIndex !== null) {
      const targetSpace = spaces[nextIndex];
      if (targetSpace) {
        event.preventDefault();
        event.stopPropagation();
        onSelectSpace(targetSpace.id);
        tabRefs.current[nextIndex]?.focus();
      }
    }
  };

  return (
    <nav aria-label="Bookmark spaces" className="ml-auto max-w-full">
      <div
        role="tablist"
        aria-label="Spaces"
        className="flex items-center gap-[2px] overflow-x-auto rounded-full border border-card-border bg-card-bg p-[2px]"
      >
        {spaces.map((space, index) => {
          const isActive = space.id === activeSpaceId;
          const shortcutHint = index < 9 ? ` (${index + 1})` : '';
          const cardCount = space.isMain
            ? Math.max(0, space.cards.filter((card) => !card.isVirtual).length - 1)
            : space.cards.length;
          const countLabel = cardCount === 1 ? '1 card' : `${cardCount} cards`;

          return (
            <button
              key={space.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              type="button"
              role="tab"
              tabIndex={isActive ? 0 : -1}
              aria-selected={isActive}
              title={`${space.name} — ${countLabel}${shortcutHint} · ←/→ or two-finger swipe`}
              onClick={() => onSelectSpace(space.id)}
              onKeyDown={(event) => handleTabKeyDown(event, index)}
              className={`shrink-0 cursor-pointer rounded-full border-0 px-[9px] py-[2px] font-heading text-[10px] leading-[14px] font-semibold tracking-[var(--tracking-heading)] whitespace-nowrap transition-colors ${
                isActive
                  ? 'bg-header-bg text-header-text ring-1 ring-accent/40'
                  : 'bg-transparent text-text-muted hover:bg-item-hover-bg hover:text-item-hover-text'
              }`}
            >
              {space.name}
            </button>
          );
        })}
      </div>
    </nav>
  );
}
