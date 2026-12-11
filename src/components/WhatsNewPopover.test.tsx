import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { WhatsNewRelease } from '../data/whats-new.ts';
import { WhatsNewPopover } from './WhatsNewPopover.tsx';

const SAMPLE_RELEASE: WhatsNewRelease = {
  version: '3.2.1',
  summary: 'Themes & custom fonts.',
  highlights: ['8 color themes', '4 typography presets'],
  action: { type: 'open-theme-picker', label: 'Try themes' },
};

describe('WhatsNewPopover', () => {
  it('opens with highlights and invokes action while closing popover', () => {
    const onAction = vi.fn();

    render(
      <WhatsNewPopover
        versionLabel="3.2.1 [11 Dec 2026]"
        release={SAMPLE_RELEASE}
        onAction={onAction}
      />,
    );

    const trigger = screen.getByRole('button', { name: /what's new/i });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog', { name: "What's new in version 3.2.1" })).toBeVisible();
    expect(screen.getByText('8 color themes')).toBeVisible();
    expect(screen.getByText('4 typography presets')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Try themes' }));

    expect(onAction).toHaveBeenCalledWith({ type: 'open-theme-picker', label: 'Try themes' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes on Escape, close button, and outside click', () => {
    render(
      <WhatsNewPopover
        versionLabel="3.2.1 [11 Dec 2026]"
        release={SAMPLE_RELEASE}
        onAction={vi.fn()}
      />,
    );

    const trigger = screen.getByRole('button', { name: /what's new/i });

    fireEvent.click(trigger);
    expect(screen.getByRole('dialog')).toBeVisible();
    fireEvent.keyDown(window, { key: 'Escape' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.getByRole('dialog')).toBeVisible();
    fireEvent.click(screen.getByRole('button', { name: "Close what's new" }));
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(trigger);
    expect(screen.getByRole('dialog')).toBeVisible();
    fireEvent.mouseDown(document.body);
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('renders plain version text when no release notes exist', () => {
    render(
      <WhatsNewPopover versionLabel="3.2.1 [11 Dec 2026]" release={null} onAction={vi.fn()} />,
    );

    expect(screen.getByText('3.2.1 [11 Dec 2026]')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});
