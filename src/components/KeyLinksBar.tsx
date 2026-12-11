import type { BookmarkCard } from '../types/BookmarkCards.ts';

interface KeyLinksBarProps {
  card: BookmarkCard;
}

export function KeyLinksBar({ card }: KeyLinksBarProps) {
  return (
    <section
      aria-label={card.name}
      className="mb-[8px] flex flex-col rounded-[6px] border border-card-border bg-highlight"
    >
      <div className="m-[3px] flex flex-row">
        {card.items.map((item) => (
          <a
            key={item.id}
            href={item.url}
            className="m-[2px] block min-h-[24px] flex-auto cursor-pointer bg-highlight py-0 pr-[6px] pl-[8px] text-center text-[14px] leading-[21px] font-bold text-text-inverse no-underline hover:rounded-[4px] hover:bg-accent hover:text-card-text"
          >
            {item.icon && (
              <img
                src={item.icon}
                alt=""
                className="-mt-[2px] mr-[6px] inline h-[16px] w-[16px] align-middle"
              />
            )}
            {item.name}
          </a>
        ))}
      </div>
    </section>
  );
}
