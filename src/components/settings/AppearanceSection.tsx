import { useId } from 'react';
import type { SearchIconPosition } from '../../helpers/extension-settings.ts';
import { FONTS, type FontId } from '../../themes/fonts.ts';
import { THEMES, type ThemeDefinition, type ThemeId } from '../../themes/themes.ts';

const SEARCH_POSITION_OPTIONS: readonly {
  readonly id: SearchIconPosition;
  readonly name: string;
}[] = [
  { id: 'left', name: 'Left' },
  { id: 'right', name: 'Right' },
];

interface ThemeSwatchesProps {
  swatches: ThemeDefinition['swatches'];
  sizeClass: string;
}

export function ThemeSwatches({ swatches, sizeClass }: ThemeSwatchesProps) {
  const [surface, accent, highlight] = swatches;
  return (
    <span className="inline-flex shrink-0 items-center gap-[2px]" aria-hidden="true">
      <span
        style={{ backgroundColor: surface }}
        className={`inline-block ${sizeClass} rounded-full border border-black/30`}
      />
      <span
        style={{ backgroundColor: accent }}
        className={`inline-block ${sizeClass} rounded-full border border-black/30`}
      />
      <span
        style={{ backgroundColor: highlight }}
        className={`inline-block ${sizeClass} rounded-full border border-black/30`}
      />
    </span>
  );
}

export interface AppearanceSectionProps {
  currentTheme: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
  currentFont: FontId;
  onSelectFont: (fontId: FontId) => void;
  searchPosition?: SearchIconPosition;
  onSelectSearchPosition?: (position: SearchIconPosition) => void;
  activeSpaceName?: string;
  isSecondarySpace?: boolean;
}

export function AppearanceSection({
  currentTheme,
  onSelectTheme,
  currentFont,
  onSelectFont,
  searchPosition = 'right',
  onSelectSearchPosition,
  activeSpaceName,
  isSecondarySpace = false,
}: AppearanceSectionProps) {
  const idPrefix = useId();
  const colorsLabelId = `${idPrefix}-colors-label`;
  const themeGroupName = `${idPrefix}-theme`;
  const fontGroupName = `${idPrefix}-font`;
  const searchPositionGroupName = `${idPrefix}-search-position`;

  const trimmedSpaceName = activeSpaceName?.trim() ?? '';
  const showSecondaryContext = Boolean(isSecondarySpace && trimmedSpaceName);

  return (
    <div>
      <fieldset aria-labelledby={colorsLabelId} className="m-0 min-w-0 border-0 p-0">
        <div className="mb-[4px] flex items-center justify-between gap-[6px] px-[4px]">
          <span
            id={colorsLabelId}
            className="min-w-0 truncate text-[9px] font-semibold tracking-wider text-text-muted uppercase"
          >
            {showSecondaryContext ? `Colors · ${trimmedSpaceName}` : 'Colors'}
          </span>
        </div>
        <div className="grid grid-cols-2 gap-[4px]">
          {THEMES.map((themeOption) => {
            const isSelected = themeOption.id === currentTheme;
            return (
              <label
                key={themeOption.id}
                className={`flex cursor-pointer items-center justify-between gap-[6px] rounded-[4px] border px-[7px] py-[5px] text-left text-[11px] leading-[15px] font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${
                  isSelected
                    ? 'border-accent bg-header-bg text-header-text'
                    : 'border-transparent bg-card-bg text-card-text hover:bg-item-hover-bg hover:text-item-hover-text'
                }`}
              >
                <input
                  type="radio"
                  name={themeGroupName}
                  value={themeOption.id}
                  checked={isSelected}
                  onChange={() => onSelectTheme(themeOption.id)}
                  className="sr-only"
                />
                <span className="inline-flex items-center gap-[5px] truncate">
                  <ThemeSwatches swatches={themeOption.swatches} sizeClass="h-[8px] w-[8px]" />
                  <span className="truncate">{themeOption.name}</span>
                </span>
                {isSelected && (
                  <span aria-hidden="true" className="shrink-0 text-[10px]">
                    ✓
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      <div className="my-[7px] border-t border-card-border" />

      <fieldset className="m-0 min-w-0 border-0 p-0">
        <legend className="mb-[4px] w-full px-[4px] py-0 text-[9px] font-semibold tracking-wider text-text-muted uppercase">
          Font
        </legend>
        <div className="grid grid-cols-2 gap-[4px]">
          {FONTS.map((fontOption) => {
            const isSelected = fontOption.id === currentFont;
            return (
              <label
                key={fontOption.id}
                style={{ fontFamily: fontOption.previewFamily }}
                className={`flex cursor-pointer items-center justify-between gap-[6px] rounded-[4px] border px-[7px] py-[5px] text-left text-[11px] leading-[15px] font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${
                  isSelected
                    ? 'border-accent bg-header-bg text-header-text'
                    : 'border-transparent bg-card-bg text-card-text hover:bg-item-hover-bg hover:text-item-hover-text'
                }`}
              >
                <input
                  type="radio"
                  name={fontGroupName}
                  value={fontOption.id}
                  checked={isSelected}
                  onChange={() => onSelectFont(fontOption.id)}
                  className="sr-only"
                />
                <span className="truncate">{fontOption.name}</span>
                {isSelected && (
                  <span aria-hidden="true" className="shrink-0 text-[10px]">
                    ✓
                  </span>
                )}
              </label>
            );
          })}
        </div>
      </fieldset>

      {onSelectSearchPosition && (
        <>
          <div className="my-[7px] border-t border-card-border" />

          <fieldset className="m-0 min-w-0 border-0 p-0">
            <legend className="mb-[4px] w-full px-[4px] py-0 text-[9px] font-semibold tracking-wider text-text-muted uppercase">
              Search icon
            </legend>
            <div className="grid grid-cols-2 gap-[4px]">
              {SEARCH_POSITION_OPTIONS.map((positionOption) => {
                const isSelected = positionOption.id === searchPosition;
                return (
                  <label
                    key={positionOption.id}
                    className={`flex cursor-pointer items-center justify-between gap-[6px] rounded-[4px] border px-[7px] py-[5px] text-left text-[11px] leading-[15px] font-medium transition-colors has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-accent ${
                      isSelected
                        ? 'border-accent bg-header-bg text-header-text'
                        : 'border-transparent bg-card-bg text-card-text hover:bg-item-hover-bg hover:text-item-hover-text'
                    }`}
                  >
                    <input
                      type="radio"
                      name={searchPositionGroupName}
                      value={positionOption.id}
                      checked={isSelected}
                      onChange={() => onSelectSearchPosition(positionOption.id)}
                      className="sr-only"
                    />
                    <span className="truncate">{positionOption.name}</span>
                    {isSelected && (
                      <span aria-hidden="true" className="shrink-0 text-[10px]">
                        ✓
                      </span>
                    )}
                  </label>
                );
              })}
            </div>
          </fieldset>
        </>
      )}
    </div>
  );
}
