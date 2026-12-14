import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { WhatsNewRelease } from '../data/whats-new.ts';
import { WhatsNewPopover } from './WhatsNewPopover.tsx';

const SAMPLE_RELEASES: readonly WhatsNewRelease[] = [
  {
    version: '3.3.0',
    summary: 'Bookmark Insights.',
    highlights: ['Suggests frequent links to bookmark'],
    action: { type: 'open-insights', label: 'Open Insights' },
  },
  {
    version: '3.2.1',
    summary: 'Themes & custom fonts.',
    highlights: ['8 color themes and 4 font styles'],
    action: { type: 'open-theme-picker', label: 'Try themes' },
  },
];

describe('WhatsNewPopover', () => {
  it('opens with recent releases and invokes actions while closing popover', () => {
    const onAction = vi.fn();

    render(<WhatsNewPopover versionLabel="3.3.0" releases={SAMPLE_RELEASES} onAction={onAction} />);

    const trigger = screen.getByRole('button', { name: /what's new/i });
    expect(trigger).toHaveAttribute('aria-expanded', 'false');

    fireEvent.click(trigger);

    expect(trigger).toHaveAttribute('aria-expanded', 'true');
    expect(screen.getByRole('dialog', { name: "What's new in version 3.3.0" })).toBeVisible();
    expect(screen.getByText('v3.3.0')).toBeVisible();
    expect(screen.getByText('v3.2.1')).toBeVisible();
    expect(screen.getByText('Suggests frequent links to bookmark')).toBeVisible();
    expect(screen.getByText('8 color themes and 4 font styles')).toBeVisible();

    fireEvent.click(screen.getByRole('button', { name: 'Open Insights' }));

    expect(onAction).toHaveBeenCalledWith({ type: 'open-insights', label: 'Open Insights' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();

    fireEvent.click(trigger);
    fireEvent.click(screen.getByRole('button', { name: 'Try themes' }));

    expect(onAction).toHaveBeenCalledWith({ type: 'open-theme-picker', label: 'Try themes' });
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument();
  });

  it('closes on Escape, close button, and outside click', () => {
    render(<WhatsNewPopover versionLabel="3.3.0" releases={SAMPLE_RELEASES} onAction={vi.fn()} />);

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
    render(<WhatsNewPopover versionLabel="3.3.0" releases={[]} onAction={vi.fn()} />);

    expect(screen.getByText('3.3.0')).toBeVisible();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });

  it('shows the getting started help link inside the popover when helpUrl is provided', () => {
    render(
      <WhatsNewPopover
        versionLabel="3.3.0"
        releases={SAMPLE_RELEASES}
        helpUrl="https://example.com/getting-started"
        onAction={vi.fn()}
      />,
    );

    expect(
      screen.queryByRole('link', { name: 'Getting started documentation' }),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /what's new/i }));

    const helpLink = screen.getByRole('link', { name: 'Getting started documentation' });
    expect(helpLink).toBeVisible();
    expect(helpLink).toHaveAttribute('href', 'https://example.com/getting-started');
    expect(helpLink).toHaveAttribute('target', '_blank');
  });
});
