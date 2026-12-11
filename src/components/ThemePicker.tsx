import { useCallback, useEffect, useRef, useState } from 'react';
import { FONTS, type FontId } from '../themes/fonts.ts';
import { THEMES, type ThemeDefinition, type ThemeId } from '../themes/themes.ts';

interface ThemePickerProps {
  currentTheme: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
  currentFont: FontId;
  onSelectFont: (fontId: FontId) => void;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
}

interface ThemeSwatchesProps {
  swatches: ThemeDefinition['swatches'];
  sizeClass: string;
}

function ThemeSwatches({ swatches, sizeClass }: ThemeSwatchesProps) {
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

export function ThemePicker({
  currentTheme,
  onSelectTheme,
  currentFont,
  onSelectFont,
  isOpen: controlledIsOpen,
  onOpenChange,
}: ThemePickerProps) {
  const [uncontrolledIsOpen, setUncontrolledIsOpen] = useState(false);
  const isOpen = controlledIsOpen ?? uncontrolledIsOpen;
  const setIsOpen = useCallback(
    (nextOpen: boolean) => {
      if (controlledIsOpen === undefined) {
        setUncontrolledIsOpen(nextOpen);
      }
      onOpenChange?.(nextOpen);
    },
    [controlledIsOpen, onOpenChange],
  );
  const containerRef = useRef<HTMLDivElement>(null);

  const activeTheme = THEMES.find((t) => t.id === currentTheme) ?? THEMES[0];
  const activeFont = FONTS.find((f) => f.id === currentFont) ?? FONTS[0];

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isOpen, setIsOpen]);

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="menu"
        aria-expanded={isOpen}
        aria-label={`Choose appearance (theme: ${activeTheme?.name ?? currentTheme}, font: ${activeFont?.name ?? currentFont})`}
        className="inline-flex cursor-pointer items-center gap-[5px] rounded-[4px] border border-card-border bg-card-bg px-[6px] py-[2px] text-[10px] leading-[14px] font-medium text-card-text hover:border-accent hover:bg-item-hover-bg hover:text-item-hover-text"
      >
        {activeTheme && (
          <ThemeSwatches swatches={activeTheme.swatches} sizeClass="h-[7px] w-[7px]" />
        )}
        <span>{activeTheme?.name ?? 'Theme'}</span>
      </button>

      {isOpen && (
        <div
          role="menu"
          aria-label="Appearance options"
          className="absolute bottom-full left-0 z-50 mb-[6px] w-[300px] rounded-[6px] border-2 border-accent bg-card-bg p-[8px] shadow-lg"
        >
          <div className="mb-[4px] px-[4px] text-[9px] font-semibold tracking-wider text-text-muted uppercase">
            Colors
          </div>
          <div className="grid grid-cols-2 gap-[4px]">
            {THEMES.map((themeOption) => {
              const isSelected = themeOption.id === currentTheme;
              return (
                <button
                  key={themeOption.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => onSelectTheme(themeOption.id)}
                  className={`flex cursor-pointer items-center justify-between gap-[6px] rounded-[4px] border px-[7px] py-[5px] text-left text-[11px] leading-[15px] font-medium transition-colors ${
                    isSelected
                      ? 'border-accent bg-header-bg text-header-text'
                      : 'border-transparent bg-card-bg text-card-text hover:bg-item-hover-bg hover:text-item-hover-text'
                  }`}
                >
                  <span className="inline-flex items-center gap-[5px] truncate">
                    <ThemeSwatches swatches={themeOption.swatches} sizeClass="h-[8px] w-[8px]" />
                    <span className="truncate">{themeOption.name}</span>
                  </span>
                  {isSelected && (
                    <span aria-hidden="true" className="shrink-0 text-[10px]">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>

          <div className="my-[7px] border-t border-card-border" />

          <div className="mb-[4px] px-[4px] text-[9px] font-semibold tracking-wider text-text-muted uppercase">
            Font
          </div>
          <div className="grid grid-cols-2 gap-[4px]">
            {FONTS.map((fontOption) => {
              const isSelected = fontOption.id === currentFont;
              return (
                <button
                  key={fontOption.id}
                  type="button"
                  role="menuitemradio"
                  aria-checked={isSelected}
                  onClick={() => onSelectFont(fontOption.id)}
                  style={{ fontFamily: fontOption.previewFamily }}
                  className={`flex cursor-pointer items-center justify-between gap-[6px] rounded-[4px] border px-[7px] py-[5px] text-left text-[11px] leading-[15px] font-medium transition-colors ${
                    isSelected
                      ? 'border-accent bg-header-bg text-header-text'
                      : 'border-transparent bg-card-bg text-card-text hover:bg-item-hover-bg hover:text-item-hover-text'
                  }`}
                >
                  <span className="truncate">{fontOption.name}</span>
                  {isSelected && (
                    <span aria-hidden="true" className="shrink-0 text-[10px]">
                      ✓
                    </span>
                  )}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
