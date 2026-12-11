import { fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LATEST_WHATS_NEW, WHATS_NEW_STORAGE_KEY } from '../../data/whats-new.ts';
import * as browserInstance from '../../helpers/browser-instance.ts';
import App from './App.tsx';

describe('App What’s New integration', () => {
  beforeEach(() => {
    window.localStorage.clear();
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue(undefined);
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('dismisses the top bar and opens the ThemePicker when clicking Try themes', () => {
    render(<App version="3.2.1 [11 Dec 2026]" />);

    expect(screen.getByRole('complementary', { name: /what's new in version/i })).toBeVisible();
    expect(screen.queryByRole('menu', { name: 'Appearance options' })).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Try themes' }));

    expect(
      screen.queryByRole('complementary', { name: /what's new in version/i }),
    ).not.toBeInTheDocument();
    expect(screen.getByRole('menu', { name: 'Appearance options' })).toBeVisible();
    expect(window.localStorage.getItem(WHATS_NEW_STORAGE_KEY)).toBe(LATEST_WHATS_NEW?.version);
  });

  it('allows reopening release highlights from the footer version and launching Try themes', () => {
    if (LATEST_WHATS_NEW) {
      window.localStorage.setItem(WHATS_NEW_STORAGE_KEY, LATEST_WHATS_NEW.version);
    }

    render(<App version="3.2.1 [11 Dec 2026]" />);

    expect(
      screen.queryByRole('complementary', { name: /what's new in version/i }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /what's new \(3\.2\.1/i }));
    expect(screen.getByRole('dialog', { name: /what's new in version/i })).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Try themes' }));

    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
    expect(screen.getByRole('menu', { name: 'Appearance options' })).toBeVisible();
  });
});
