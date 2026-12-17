import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FONTS } from '../themes/fonts.ts';
import { THEMES } from '../themes/themes.ts';
import { SettingsPanel } from './SettingsPanel.tsx';

describe('SettingsPanel', () => {
  it('renders a Settings trigger reflecting active theme and font, opens dialog with all colors and fonts, and invokes callbacks', () => {
    const onSelectTheme = vi.fn();
    const onSelectFont = vi.fn();
    render(
      <SettingsPanel
        currentTheme="glovo"
        onSelectTheme={onSelectTheme}
        currentFont="montserrat"
        onSelectFont={onSelectFont}
      />,
    );

    const trigger = screen.getByRole('button', {
      name: /settings \(theme: glovo, font: montserrat\)/i,
    });
    expect(trigger).toHaveTextContent('Settings');
    expect(trigger).toHaveAttribute('aria-haspopup', 'dialog');
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog', { name: 'Extension settings' })).toBeVisible();
    // Single section should not render a redundant tablist
    expect(screen.queryByRole('tablist')).not.toBeInTheDocument();

    expect(screen.getAllByRole('radio')).toHaveLength(THEMES.length + FONTS.length);

    expect(screen.getByRole('radio', { name: 'Glovo' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Montserrat' })).toBeChecked();

    fireEvent.click(screen.getByRole('radio', { name: 'Blue Light' }));
    expect(onSelectTheme).toHaveBeenCalledWith('blue-light');

    fireEvent.click(screen.getByRole('radio', { name: 'Inter' }));
    expect(onSelectFont).toHaveBeenCalledWith('inter');
  });

  it('closes dialog on close button click, Escape, and outside click', () => {
    render(
      <SettingsPanel
        currentTheme="glovo"
        onSelectTheme={vi.fn()}
        currentFont="montserrat"
        onSelectFont={vi.fn()}
      />,
    );

    const trigger = screen.getByRole('button', { name: /settings \(theme:/i });

    fireEvent.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Extension settings' })).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Close settings' }));
    expect(screen.queryByRole('dialog', { name: 'Extension settings' })).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Extension settings' })).toBeVisible();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog', { name: 'Extension settings' })).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.getByRole('dialog', { name: 'Extension settings' })).toBeVisible();

    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('dialog', { name: 'Extension settings' })).not.toBeInTheDocument();
  });

  it('supports controlled isOpen and onOpenChange props', () => {
    const onOpenChange = vi.fn();
    const { rerender } = render(
      <SettingsPanel
        currentTheme="glovo"
        onSelectTheme={vi.fn()}
        currentFont="montserrat"
        onSelectFont={vi.fn()}
        isOpen={false}
        onOpenChange={onOpenChange}
      />,
    );

    expect(screen.queryByRole('dialog', { name: 'Extension settings' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /settings \(theme:/i }));
    expect(onOpenChange).toHaveBeenCalledWith(true);

    rerender(
      <SettingsPanel
        currentTheme="glovo"
        onSelectTheme={vi.fn()}
        currentFont="montserrat"
        onSelectFont={vi.fn()}
        isOpen={true}
        onOpenChange={onOpenChange}
      />,
    );

    expect(screen.getByRole('dialog', { name: 'Extension settings' })).toBeVisible();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(onOpenChange).toHaveBeenCalledWith(false);
  });

  it('renders a segmented tab strip and switches sections when additional sections are provided', () => {
    const onActiveSectionChange = vi.fn();
    render(
      <SettingsPanel
        currentTheme="glovo"
        onSelectTheme={vi.fn()}
        currentFont="montserrat"
        onSelectFont={vi.fn()}
        isOpen={true}
        onActiveSectionChange={onActiveSectionChange}
        sections={[
          {
            id: 'cards',
            label: 'Cards',
            content: <div>Dynamic cards controls</div>,
          },
        ]}
      />,
    );

    expect(screen.getByRole('tablist', { name: 'Settings sections' })).toBeVisible();
    const appearanceTab = screen.getByRole('tab', { name: 'Appearance' });
    const cardsTab = screen.getByRole('tab', { name: 'Cards' });

    expect(appearanceTab).toHaveAttribute('aria-selected', 'true');
    expect(cardsTab).toHaveAttribute('aria-selected', 'false');

    const tabpanels = screen.getAllByRole('tabpanel', { hidden: true });
    expect(tabpanels).toHaveLength(2);
    const appearancePanel = tabpanels[0];
    const cardsPanel = tabpanels[1];
    expect(appearancePanel).toHaveAttribute('id', 'settings-panel-appearance');
    expect(cardsPanel).toHaveAttribute('id', 'settings-panel-cards');
    expect(screen.getByRole('tabpanel', { name: 'Appearance' })).toBe(appearancePanel);

    expect(appearancePanel?.parentElement).toHaveClass('grid');
    expect(appearancePanel).toHaveClass('col-start-1', 'row-start-1', 'visible');
    expect(appearancePanel).toBeVisible();
    expect(appearancePanel).not.toHaveAttribute('aria-hidden', 'true');
    expect(appearancePanel).not.toHaveAttribute('inert');
    expect(screen.getByRole('radio', { name: 'Glovo' })).toBeVisible();

    expect(cardsPanel).toHaveClass(
      'col-start-1',
      'row-start-1',
      'invisible',
      'pointer-events-none',
      'select-none',
    );
    expect(cardsPanel).not.toBeVisible();
    expect(cardsPanel).toHaveAttribute('aria-hidden', 'true');
    expect(cardsPanel).toHaveAttribute('inert');

    fireEvent.click(cardsTab);

    expect(onActiveSectionChange).toHaveBeenCalledWith('cards');
    expect(cardsTab).toHaveAttribute('aria-selected', 'true');
    expect(appearanceTab).toHaveAttribute('aria-selected', 'false');
    expect(screen.getByRole('tabpanel', { name: 'Cards' })).toBe(cardsPanel);

    expect(cardsPanel).toHaveClass('col-start-1', 'row-start-1', 'visible');
    expect(cardsPanel).toBeVisible();
    expect(cardsPanel).not.toHaveAttribute('aria-hidden', 'true');
    expect(cardsPanel).not.toHaveAttribute('inert');
    expect(screen.getByText('Dynamic cards controls')).toBeVisible();

    expect(appearancePanel).toHaveClass(
      'col-start-1',
      'row-start-1',
      'invisible',
      'pointer-events-none',
      'select-none',
    );
    expect(appearancePanel).not.toBeVisible();
    expect(appearancePanel).toHaveAttribute('aria-hidden', 'true');
    expect(appearancePanel).toHaveAttribute('inert');
  });

  it('shows space-aware Colors header states for Main, inherited secondary space, and overridden secondary space', () => {
    const onResetSpaceTheme = vi.fn();
    const { rerender } = render(
      <SettingsPanel
        currentTheme="glovo"
        onSelectTheme={vi.fn()}
        currentFont="montserrat"
        onSelectFont={vi.fn()}
        activeSpaceName="Main"
        isSecondarySpace={false}
        hasSecondarySpaces={false}
        isOpen={true}
      />,
    );

    expect(screen.getByText('Colors')).toBeVisible();
    expect(screen.queryByText('Default')).not.toBeInTheDocument();
    expect(screen.queryByText('Using default')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /use default/i })).not.toBeInTheDocument();

    // Main with secondary spaces shows subtle Default hint
    rerender(
      <SettingsPanel
        currentTheme="glovo"
        onSelectTheme={vi.fn()}
        currentFont="montserrat"
        onSelectFont={vi.fn()}
        activeSpaceName="Main"
        isSecondarySpace={false}
        hasSecondarySpaces={true}
        isOpen={true}
      />,
    );

    expect(screen.getByText('Colors')).toBeVisible();
    expect(screen.getByText('Default')).toBeVisible();

    // Secondary space inheriting default theme
    rerender(
      <SettingsPanel
        currentTheme="glovo"
        onSelectTheme={vi.fn()}
        currentFont="montserrat"
        onSelectFont={vi.fn()}
        activeSpaceName="Work"
        isSecondarySpace={true}
        isSpaceThemeOverride={false}
        onResetSpaceTheme={onResetSpaceTheme}
        hasSecondarySpaces={true}
        isOpen={true}
      />,
    );

    expect(screen.getByText('Colors · Work')).toBeVisible();
    expect(screen.getByText('Using default')).toBeVisible();
    expect(screen.queryByRole('button', { name: /use default/i })).not.toBeInTheDocument();

    // Secondary space with custom theme override
    rerender(
      <SettingsPanel
        currentTheme="nord"
        onSelectTheme={vi.fn()}
        currentFont="montserrat"
        onSelectFont={vi.fn()}
        activeSpaceName="Work"
        isSecondarySpace={true}
        isSpaceThemeOverride={true}
        onResetSpaceTheme={onResetSpaceTheme}
        hasSecondarySpaces={true}
        isOpen={true}
      />,
    );

    expect(screen.getByText('Colors · Work')).toBeVisible();
    expect(screen.queryByText('Using default')).not.toBeInTheDocument();
    const resetButton = screen.getByRole('button', { name: 'Use default theme for Work' });
    expect(resetButton).toHaveTextContent('Use default');

    fireEvent.click(resetButton);
    expect(onResetSpaceTheme).toHaveBeenCalledOnce();
  });
});
