import type { BookmarkCardItem } from '../types/BookmarkCards.ts';

interface CardItemsProps {
  items: readonly BookmarkCardItem[];
}

export function CardItems({ items }: CardItemsProps) {
  return (
    <div className="m-[3px] flex flex-col">
      {items.map((item) => (
        <a
          key={item.id}
          href={item.url}
          className="m-[2px] block cursor-pointer bg-card-bg py-0 pr-[6px] pl-[8px] text-[13px] leading-[19.5px] text-card-text no-underline hover:rounded-[4px] hover:bg-accent hover:text-highlight"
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
  );
}
