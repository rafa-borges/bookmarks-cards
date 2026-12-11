import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import { FONTS } from '../themes/fonts.ts';
import { THEMES } from '../themes/themes.ts';
import { ThemePicker } from './ThemePicker.tsx';

describe('ThemePicker', () => {
  it('opens menu with all colors and fonts, marks active selections, and invokes callbacks', () => {
    const onSelectTheme = vi.fn();
    const onSelectFont = vi.fn();
    render(
      <ThemePicker
        currentTheme="glovo"
        onSelectTheme={onSelectTheme}
        currentFont="montserrat"
        onSelectFont={onSelectFont}
      />,
    );

    const trigger = screen.getByRole('button', { name: /choose appearance/i });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getAllByRole('menuitemradio')).toHaveLength(THEMES.length + FONTS.length);

    expect(screen.getByRole('menuitemradio', { name: 'Glovo' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(screen.getByRole('menuitemradio', { name: 'Montserrat' })).toHaveAttribute(
      'aria-checked',
      'true',
    );

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Blue Light' }));
    expect(onSelectTheme).toHaveBeenCalledWith('blue-light');

    fireEvent.click(screen.getByRole('menuitemradio', { name: 'Inter' }));
    expect(onSelectFont).toHaveBeenCalledWith('inter');
  });

  it('closes menu on Escape and outside click', () => {
    render(
      <ThemePicker
        currentTheme="glovo"
        onSelectTheme={vi.fn()}
        currentFont="montserrat"
        onSelectFont={vi.fn()}
      />,
    );

    const trigger = screen.getByRole('button', { name: /choose appearance/i });
    fireEvent.click(trigger);
    expect(screen.getByRole('menu', { name: 'Appearance options' })).toBeVisible();

    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('menu', { name: 'Appearance options' })).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.getByRole('menu', { name: 'Appearance options' })).toBeVisible();

    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('menu', { name: 'Appearance options' })).not.toBeInTheDocument();
  });
});
