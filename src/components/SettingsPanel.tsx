import {
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  useCallback,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { SearchIconPosition } from '../helpers/extension-settings.ts';
import { useDismissibleLayer } from '../hooks/useDismissibleLayer.ts';
import { FONTS, type FontId } from '../themes/fonts.ts';
import { THEMES, type ThemeId } from '../themes/themes.ts';
import { AppearanceSection, ThemeSwatches } from './settings/AppearanceSection.tsx';

export interface SettingsSectionTab {
  readonly id: string;
  readonly label: string;
  readonly badge?: number;
  readonly content: ReactNode;
}

export interface SettingsPanelProps {
  currentTheme: ThemeId;
  onSelectTheme: (themeId: ThemeId) => void;
  currentFont: FontId;
  onSelectFont: (fontId: FontId) => void;
  searchPosition?: SearchIconPosition;
  onSelectSearchPosition?: (position: SearchIconPosition) => void;
  activeSpaceName?: string;
  isSecondarySpace?: boolean;
  isOpen?: boolean;
  onOpenChange?: (open: boolean) => void;
  sections?: readonly SettingsSectionTab[];
  activeSectionId?: string;
  onActiveSectionChange?: (sectionId: string) => void;
}

export const APPEARANCE_SECTION_ID = 'appearance';

export function SettingsPanel({
  currentTheme,
  onSelectTheme,
  currentFont,
  onSelectFont,
  searchPosition,
  onSelectSearchPosition,
  activeSpaceName,
  isSecondarySpace,
  isOpen: controlledIsOpen,
  onOpenChange,
  sections,
  activeSectionId: controlledSectionId,
  onActiveSectionChange,
}: SettingsPanelProps) {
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

  const [uncontrolledSectionId, setUncontrolledSectionId] = useState<string>(APPEARANCE_SECTION_ID);
  const requestedSectionId = controlledSectionId ?? uncontrolledSectionId;
  const setActiveSectionId = useCallback(
    (nextSectionId: string) => {
      if (controlledSectionId === undefined) {
        setUncontrolledSectionId(nextSectionId);
      }
      onActiveSectionChange?.(nextSectionId);
    },
    [controlledSectionId, onActiveSectionChange],
  );

  const containerRef = useRef<HTMLDivElement>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({});
  const dismissRefs = useMemo(() => [containerRef], []);

  const closeSettings = useCallback(
    (restoreFocus: boolean) => {
      setIsOpen(false);
      if (restoreFocus) {
        triggerRef.current?.focus();
      }
    },
    [setIsOpen],
  );

  const handleDismiss = useCallback(
    (reason: 'escape' | 'outside') => {
      closeSettings(reason === 'escape');
    },
    [closeSettings],
  );

  const activeTheme = THEMES.find((t) => t.id === currentTheme) ?? THEMES[0];
  const activeFont = FONTS.find((f) => f.id === currentFont) ?? FONTS[0];

  const appearanceSection: SettingsSectionTab = {
    id: APPEARANCE_SECTION_ID,
    label: 'Appearance',
    content: (
      <AppearanceSection
        currentTheme={currentTheme}
        onSelectTheme={onSelectTheme}
        currentFont={currentFont}
        onSelectFont={onSelectFont}
        searchPosition={searchPosition}
        onSelectSearchPosition={onSelectSearchPosition}
        activeSpaceName={activeSpaceName}
        isSecondarySpace={isSecondarySpace}
      />
    ),
  };

  const resolvedSections: readonly SettingsSectionTab[] =
    sections && sections.length > 0
      ? [appearanceSection, ...sections.filter((section) => section.id !== APPEARANCE_SECTION_ID)]
      : [appearanceSection];

  const hasMultipleSections = resolvedSections.length > 1;
  const activeSection =
    resolvedSections.find((section) => section.id === requestedSectionId) ?? appearanceSection;

  const handleTabKeyDown = (event: ReactKeyboardEvent<HTMLButtonElement>, index: number) => {
    let nextIndex: number | null = null;
    if (event.key === 'ArrowRight') {
      nextIndex = (index + 1) % resolvedSections.length;
    } else if (event.key === 'ArrowLeft') {
      nextIndex = (index - 1 + resolvedSections.length) % resolvedSections.length;
    } else if (event.key === 'Home') {
      nextIndex = 0;
    } else if (event.key === 'End') {
      nextIndex = resolvedSections.length - 1;
    }

    if (nextIndex !== null) {
      const nextSection = resolvedSections[nextIndex];
      if (nextSection) {
        event.preventDefault();
        event.stopPropagation();
        setActiveSectionId(nextSection.id);
        tabRefs.current[nextSection.id]?.focus();
      }
    }
  };

  useDismissibleLayer({
    isOpen,
    onDismiss: handleDismiss,
    refs: dismissRefs,
  });

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        ref={triggerRef}
        type="button"
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={`Settings (theme: ${activeTheme?.name ?? currentTheme}, font: ${activeFont?.name ?? currentFont})`}
        className="inline-flex cursor-pointer items-center gap-[5px] rounded-[4px] border border-card-border bg-card-bg px-[6px] py-[2px] text-[10px] leading-[14px] font-medium text-card-text hover:border-accent hover:bg-item-hover-bg hover:text-item-hover-text"
      >
        {activeTheme && (
          <ThemeSwatches swatches={activeTheme.swatches} sizeClass="h-[7px] w-[7px]" />
        )}
        <span>Settings</span>
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label="Extension settings"
          className="absolute bottom-full left-0 z-50 mb-[6px] w-[320px] rounded-[6px] border-2 border-accent bg-card-bg p-[10px] text-card-text shadow-lg"
        >
          <div className="mb-[8px] flex items-center justify-between gap-[6px]">
            <span className="text-[9px] font-semibold tracking-wider text-text-muted uppercase">
              Settings
            </span>
            <button
              type="button"
              onClick={() => closeSettings(true)}
              aria-label="Close settings"
              className="inline-flex h-[18px] w-[18px] cursor-pointer items-center justify-center rounded-[4px] border-0 bg-transparent p-0 text-[13px] leading-none text-text-muted transition-colors hover:bg-item-hover-bg hover:text-item-hover-text"
            >
              ×
            </button>
          </div>

          {hasMultipleSections && (
            <div
              role="tablist"
              aria-label="Settings sections"
              className="mb-[8px] flex items-center gap-[2px] rounded-[5px] border border-card-border bg-page-bg p-[2px]"
            >
              {resolvedSections.map((section, index) => {
                const isSelected = section.id === activeSection.id;
                return (
                  <button
                    key={section.id}
                    ref={(node) => {
                      tabRefs.current[section.id] = node;
                    }}
                    type="button"
                    role="tab"
                    tabIndex={isSelected ? 0 : -1}
                    id={`settings-tab-${section.id}`}
                    aria-selected={isSelected}
                    aria-controls={`settings-panel-${section.id}`}
                    onClick={() => setActiveSectionId(section.id)}
                    onKeyDown={(event) => handleTabKeyDown(event, index)}
                    className={`inline-flex flex-1 cursor-pointer items-center justify-center gap-[4px] rounded-[4px] border-0 px-[6px] py-[3px] font-heading text-[10px] leading-[14px] font-semibold whitespace-nowrap transition-colors ${
                      isSelected
                        ? 'bg-header-bg text-header-text'
                        : 'bg-transparent text-text-muted hover:bg-item-hover-bg hover:text-item-hover-text'
                    }`}
                  >
                    <span>{section.label}</span>
                    {section.badge !== undefined && section.badge > 0 && (
                      <span className="rounded-full bg-accent px-[4px] text-[9px] leading-[13px] font-semibold text-accent-text">
                        {section.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          )}

          {hasMultipleSections ? (
            <div className="grid">
              {resolvedSections.map((section) => {
                const isSelected = section.id === activeSection.id;
                return (
                  <div
                    key={section.id}
                    role="tabpanel"
                    id={`settings-panel-${section.id}`}
                    aria-labelledby={`settings-tab-${section.id}`}
                    aria-hidden={isSelected ? undefined : true}
                    inert={!isSelected}
                    style={isSelected ? undefined : { visibility: 'hidden' }}
                    className={`col-start-1 row-start-1 ${
                      isSelected ? 'visible' : 'invisible pointer-events-none select-none'
                    }`}
                  >
                    {section.content}
                  </div>
                );
              })}
            </div>
          ) : (
            activeSection.content
          )}
        </div>
      )}
    </div>
  );
}
