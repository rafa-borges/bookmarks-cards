import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { WhatsNewRelease } from '../data/whats-new.ts';
import { WhatsNewBar } from './WhatsNewBar.tsx';

describe('WhatsNewBar', () => {
  it('renders summary and dismisses on close button click', () => {
    const onDismiss = vi.fn();
    const onAction = vi.fn();
    const release: WhatsNewRelease = {
      version: '3.2.1',
      summary: 'Themes & custom fonts are now available.',
      highlights: ['8 themes'],
    };

    render(<WhatsNewBar release={release} onDismiss={onDismiss} onAction={onAction} />);

    expect(screen.getByText('New in v3.2.1')).toBeVisible();
    expect(screen.getByText(release.summary)).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Dismiss announcement' }));
    expect(onDismiss).toHaveBeenCalledOnce();
    expect(onAction).not.toHaveBeenCalled();
  });

  it('dismisses and triggers in-app action when action button is clicked', () => {
    const onDismiss = vi.fn();
    const onAction = vi.fn();
    const release: WhatsNewRelease = {
      version: '3.2.1',
      summary: 'Themes & custom fonts.',
      highlights: ['8 themes'],
      action: { type: 'open-theme-picker', label: 'Try themes' },
    };

    render(<WhatsNewBar release={release} onDismiss={onDismiss} onAction={onAction} />);

    fireEvent.click(screen.getByRole('button', { name: 'Try themes' }));

    expect(onDismiss).toHaveBeenCalledOnce();
    expect(onAction).toHaveBeenCalledWith({ type: 'open-theme-picker', label: 'Try themes' });
  });

  it('renders external link actions with safe attributes and dismisses on click', () => {
    const onDismiss = vi.fn();
    const release: WhatsNewRelease = {
      version: '3.3.0',
      summary: 'See the full release notes.',
      highlights: ['Details on GitHub'],
      action: {
        type: 'external-link',
        label: 'Read notes',
        url: 'https://github.com/rafa-borges/bookmarks-cards/releases',
      },
    };

    render(<WhatsNewBar release={release} onDismiss={onDismiss} onAction={vi.fn()} />);

    const link = screen.getByRole('link', { name: 'Read notes' });
    expect(link).toHaveAttribute('href', 'https://github.com/rafa-borges/bookmarks-cards/releases');
    expect(link).toHaveAttribute('target', '_blank');
    expect(link).toHaveAttribute('rel', 'noopener noreferrer');

    fireEvent.click(link);
    expect(onDismiss).toHaveBeenCalledOnce();
  });
});
