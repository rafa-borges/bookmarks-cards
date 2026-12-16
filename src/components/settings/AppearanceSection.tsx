import { useId } from 'react';
import { FONTS, type FontId } from '../../themes/fonts.ts';
import { THEMES, type ThemeDefinition, type ThemeId } from '../../themes/themes.ts';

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
  activeSpaceName?: string;
  isSecondarySpace?: boolean;
  isSpaceThemeOverride?: boolean;
  onResetSpaceTheme?: () => void;
  hasSecondarySpaces?: boolean;
}

export function AppearanceSection({
  currentTheme,
  onSelectTheme,
  currentFont,
  onSelectFont,
  activeSpaceName,
  isSecondarySpace = false,
  isSpaceThemeOverride = false,
  onResetSpaceTheme,
  hasSecondarySpaces = false,
}: AppearanceSectionProps) {
  const idPrefix = useId();
  const colorsLabelId = `${idPrefix}-colors-label`;
  const themeGroupName = `${idPrefix}-theme`;
  const fontGroupName = `${idPrefix}-font`;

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
          {showSecondaryContext ? (
            isSpaceThemeOverride && onResetSpaceTheme ? (
              <button
                type="button"
                onClick={onResetSpaceTheme}
                aria-label={`Use default theme for ${trimmedSpaceName}`}
                className="shrink-0 cursor-pointer rounded-[3px] border-0 bg-transparent px-[4px] py-[1px] text-[9px] leading-[12px] font-medium text-accent transition-colors hover:bg-item-hover-bg hover:text-item-hover-text focus-visible:ring-2 focus-visible:ring-accent focus-visible:outline-none"
              >
                Use default
              </button>
            ) : (
              <span className="shrink-0 text-[9px] leading-[12px] font-normal text-text-muted">
                Using default
              </span>
            )
          ) : (
            hasSecondarySpaces && (
              <span className="shrink-0 text-[9px] leading-[12px] font-normal text-text-muted">
                Default
              </span>
            )
          )}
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
    </div>
  );
}
