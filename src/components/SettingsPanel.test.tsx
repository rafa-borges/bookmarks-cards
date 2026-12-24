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

    fireEvent.click(screen.getByRole('radio', { name: 'Red Light' }));
    expect(onSelectTheme).toHaveBeenCalledWith('red-light');
    expect(screen.queryByRole('radio', { name: 'Blue Light' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('radio', { name: 'Inter' }));
    expect(onSelectFont).toHaveBeenCalledWith('inter');
  });

  it('supports configuring search icon position (default right, switchable to left)', () => {
    const onSelectSearchPosition = vi.fn();
    render(
      <SettingsPanel
        currentTheme="glovo"
        onSelectTheme={vi.fn()}
        currentFont="montserrat"
        onSelectFont={vi.fn()}
        searchPosition="right"
        onSelectSearchPosition={onSelectSearchPosition}
        isOpen={true}
      />,
    );

    expect(screen.getByRole('radio', { name: 'Right' })).toBeChecked();
    expect(screen.getByRole('radio', { name: 'Left' })).not.toBeChecked();

    fireEvent.click(screen.getByRole('radio', { name: 'Left' }));
    expect(onSelectSearchPosition).toHaveBeenCalledWith('left');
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

  it('shows space-aware Colors header without default or use-default links', () => {
    const { rerender } = render(
      <SettingsPanel
        currentTheme="glovo"
        onSelectTheme={vi.fn()}
        currentFont="montserrat"
        onSelectFont={vi.fn()}
        activeSpaceName="Main"
        isSecondarySpace={false}
        isOpen={true}
      />,
    );

    expect(screen.getByText('Colors')).toBeVisible();
    expect(screen.queryByText('Default')).not.toBeInTheDocument();
    expect(screen.queryByText('Using default')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /use default/i })).not.toBeInTheDocument();

    // Secondary space shows space name context without any default/reset link
    rerender(
      <SettingsPanel
        currentTheme="nord"
        onSelectTheme={vi.fn()}
        currentFont="montserrat"
        onSelectFont={vi.fn()}
        activeSpaceName="Work"
        isSecondarySpace={true}
        isOpen={true}
      />,
    );

    expect(screen.getByText('Colors · Work')).toBeVisible();
    expect(screen.queryByText('Default')).not.toBeInTheDocument();
    expect(screen.queryByText('Using default')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /use default/i })).not.toBeInTheDocument();
  });

  it('supports roving tabIndex and arrow/Home/End navigation across section tabs and restores focus on Escape', () => {
    render(
      <SettingsPanel
        currentTheme="glovo"
        onSelectTheme={vi.fn()}
        currentFont="montserrat"
        onSelectFont={vi.fn()}
        sections={[
          { id: 'cards', label: 'Cards', content: <div>Cards panel</div> },
          { id: 'split-view', label: 'Split View', content: <div>Split panel</div> },
        ]}
      />,
    );

    const trigger = screen.getByRole('button', { name: /settings \(theme:/i });
    trigger.focus();
    fireEvent.click(trigger);

    const appearanceTab = screen.getByRole('tab', { name: 'Appearance' });
    const cardsTab = screen.getByRole('tab', { name: 'Cards' });
    const splitTab = screen.getByRole('tab', { name: 'Split View' });

    expect(appearanceTab).toHaveAttribute('tabindex', '0');
    expect(cardsTab).toHaveAttribute('tabindex', '-1');

    appearanceTab.focus();
    fireEvent.keyDown(appearanceTab, { key: 'ArrowRight' });
    expect(cardsTab).toHaveAttribute('aria-selected', 'true');
    expect(cardsTab).toHaveFocus();

    fireEvent.keyDown(cardsTab, { key: 'End' });
    expect(splitTab).toHaveAttribute('aria-selected', 'true');
    expect(splitTab).toHaveFocus();

    fireEvent.keyDown(splitTab, { key: 'Home' });
    expect(appearanceTab).toHaveAttribute('aria-selected', 'true');
    expect(appearanceTab).toHaveFocus();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(trigger).toHaveFocus();
  });
});
