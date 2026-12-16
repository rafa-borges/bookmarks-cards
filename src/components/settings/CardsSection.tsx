import {
  type DynamicCardConfig,
  MAX_DYNAMIC_CARD_ITEMS,
  MIN_DYNAMIC_CARD_ITEMS,
} from '../../helpers/extension-settings.ts';

export const CARDS_SECTION_ID = 'cards';

export interface CardsSectionProps {
  recentlyClosed: DynamicCardConfig;
  onUpdateRecentlyClosed: (patch: Partial<DynamicCardConfig>) => void;
}

export function CardsSection({ recentlyClosed, onUpdateRecentlyClosed }: CardsSectionProps) {
  const clampedLimit = Math.min(
    MAX_DYNAMIC_CARD_ITEMS,
    Math.max(MIN_DYNAMIC_CARD_ITEMS, Math.round(recentlyClosed.limit)),
  );
  const isDecreaseDisabled = !recentlyClosed.enabled || clampedLimit <= MIN_DYNAMIC_CARD_ITEMS;
  const isIncreaseDisabled = !recentlyClosed.enabled || clampedLimit >= MAX_DYNAMIC_CARD_ITEMS;

  const handleDecrease = () => {
    if (isDecreaseDisabled) {
      return;
    }
    onUpdateRecentlyClosed({ limit: Math.max(MIN_DYNAMIC_CARD_ITEMS, clampedLimit - 1) });
  };

  const handleIncrease = () => {
    if (isIncreaseDisabled) {
      return;
    }
    onUpdateRecentlyClosed({ limit: Math.min(MAX_DYNAMIC_CARD_ITEMS, clampedLimit + 1) });
  };

  return (
    <div className="flex flex-col gap-[8px]">
      <section
        aria-label="Recently Closed card settings"
        className="flex flex-col gap-[8px] rounded-[5px] border border-card-border bg-page-bg p-[8px]"
      >
        <div className="flex items-start justify-between gap-[10px]">
          <div className="flex min-w-0 flex-col gap-[2px]">
            <span className="text-[11px] leading-[15px] font-semibold text-card-text">
              Recently Closed
            </span>
            <span className="text-[10px] leading-[14px] text-text-muted">
              Recently closed tabs card on Main
            </span>
          </div>
          <button
            type="button"
            role="switch"
            aria-checked={recentlyClosed.enabled}
            aria-label="Show Recently Closed card"
            onClick={() => onUpdateRecentlyClosed({ enabled: !recentlyClosed.enabled })}
            className={`relative mt-[1px] inline-flex h-[18px] w-[32px] shrink-0 cursor-pointer items-center rounded-full border transition-colors ${
              recentlyClosed.enabled
                ? 'border-accent bg-accent'
                : 'border-card-border bg-text-muted/35'
            }`}
          >
            <span
              aria-hidden="true"
              className={`inline-block h-[12px] w-[12px] rounded-full bg-white shadow-sm transition-transform ${
                recentlyClosed.enabled ? 'translate-x-[16px]' : 'translate-x-[2px]'
              }`}
            />
          </button>
        </div>

        <div
          className={`flex items-center justify-between gap-[8px] border-t border-card-border pt-[7px] transition-opacity ${
            recentlyClosed.enabled ? 'opacity-100' : 'opacity-45'
          }`}
        >
          <span className="text-[10px] leading-[14px] font-medium text-card-text">
            Items to show
          </span>
          <div className="inline-flex items-center gap-[4px]">
            <button
              type="button"
              aria-label="Decrease Recently Closed items"
              disabled={isDecreaseDisabled}
              onClick={handleDecrease}
              className="inline-flex h-[20px] w-[20px] cursor-pointer items-center justify-center rounded-[4px] border border-card-border bg-card-bg p-0 text-[12px] leading-none font-semibold text-card-text transition-colors hover:border-accent hover:bg-item-hover-bg hover:text-item-hover-text disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-card-border disabled:hover:bg-card-bg disabled:hover:text-card-text"
            >
              -
            </button>
            <output
              aria-label="Recently Closed items count"
              className="min-w-[22px] text-center text-[11px] leading-[15px] font-semibold text-card-text tabular-nums"
            >
              {clampedLimit}
            </output>
            <button
              type="button"
              aria-label="Increase Recently Closed items"
              disabled={isIncreaseDisabled}
              onClick={handleIncrease}
              className="inline-flex h-[20px] w-[20px] cursor-pointer items-center justify-center rounded-[4px] border border-card-border bg-card-bg p-0 text-[12px] leading-none font-semibold text-card-text transition-colors hover:border-accent hover:bg-item-hover-bg hover:text-item-hover-text disabled:cursor-not-allowed disabled:opacity-50 disabled:hover:border-card-border disabled:hover:bg-card-bg disabled:hover:text-card-text"
            >
              +
            </button>
          </div>
        </div>
      </section>
    </div>
  );
}
