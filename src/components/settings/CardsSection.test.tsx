import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  MAX_DYNAMIC_CARD_ITEMS,
  MIN_DYNAMIC_CARD_ITEMS,
} from '../../helpers/extension-settings.ts';
import { CardsSection, type CardsSectionProps } from './CardsSection.tsx';

function createProps(overrides: Partial<CardsSectionProps> = {}): CardsSectionProps {
  return {
    recentlyClosed: { enabled: true, limit: 5 },
    onUpdateRecentlyClosed: vi.fn(),
    trendingContent: { enabled: false, limit: 10 },
    onUpdateTrendingContent: vi.fn(),
    hasHistoryPermission: false,
    onRequestHistoryPermission: vi.fn().mockResolvedValue(true),
    onRevokeHistoryPermission: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}

describe('CardsSection', () => {
  it('places Trending Content first and Recently Closed second', () => {
    render(<CardsSection {...createProps()} />);

    const trendingSection = screen.getByRole('region', {
      name: 'Trending Content card settings',
    });
    const recentlyClosedSection = screen.getByRole('region', {
      name: 'Recently Closed card settings',
    });

    expect(
      trendingSection.compareDocumentPosition(recentlyClosedSection) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
  });

  it('renders Recently Closed controls with toggle and item count stepper', () => {
    render(<CardsSection {...createProps()} />);

    const recentlyClosedSection = screen.getByRole('region', {
      name: 'Recently Closed card settings',
    });
    expect(within(recentlyClosedSection).getByText('Recently Closed')).toBeVisible();
    expect(
      within(recentlyClosedSection).getByText('Recently closed tabs card on Main'),
    ).toBeVisible();
    expect(within(recentlyClosedSection).getByText('Items to show')).toBeVisible();

    const toggle = screen.getByRole('switch', { name: 'Show Recently Closed card' });
    expect(toggle).toHaveAttribute('aria-checked', 'true');

    expect(screen.getByRole('status', { name: 'Recently Closed items count' })).toHaveTextContent(
      '5',
    );
    expect(screen.getByRole('button', { name: 'Decrease Recently Closed items' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Increase Recently Closed items' })).toBeEnabled();
  });

  it('toggles Recently Closed enabled state on switch click', () => {
    const onUpdateRecentlyClosed = vi.fn();
    const { rerender } = render(<CardsSection {...createProps({ onUpdateRecentlyClosed })} />);

    fireEvent.click(screen.getByRole('switch', { name: 'Show Recently Closed card' }));
    expect(onUpdateRecentlyClosed).toHaveBeenCalledWith({ enabled: false });

    rerender(
      <CardsSection
        {...createProps({
          recentlyClosed: { enabled: false, limit: 5 },
          onUpdateRecentlyClosed,
        })}
      />,
    );

    fireEvent.click(screen.getByRole('switch', { name: 'Show Recently Closed card' }));
    expect(onUpdateRecentlyClosed).toHaveBeenCalledWith({ enabled: true });
  });

  it('increments and decrements Recently Closed item limit within 1..25 bounds', () => {
    const onUpdateRecentlyClosed = vi.fn();
    const { rerender } = render(<CardsSection {...createProps({ onUpdateRecentlyClosed })} />);

    fireEvent.click(screen.getByRole('button', { name: 'Decrease Recently Closed items' }));
    expect(onUpdateRecentlyClosed).toHaveBeenLastCalledWith({ limit: 4 });

    fireEvent.click(screen.getByRole('button', { name: 'Increase Recently Closed items' }));
    expect(onUpdateRecentlyClosed).toHaveBeenLastCalledWith({ limit: 6 });

    // Lower bound: 1 disables decrease
    rerender(
      <CardsSection
        {...createProps({
          recentlyClosed: { enabled: true, limit: MIN_DYNAMIC_CARD_ITEMS },
          onUpdateRecentlyClosed,
        })}
      />,
    );
    expect(screen.getByRole('button', { name: 'Decrease Recently Closed items' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Increase Recently Closed items' })).toBeEnabled();

    // Upper bound: 25 disables increase
    rerender(
      <CardsSection
        {...createProps({
          recentlyClosed: { enabled: true, limit: MAX_DYNAMIC_CARD_ITEMS },
          onUpdateRecentlyClosed,
        })}
      />,
    );
    expect(screen.getByRole('button', { name: 'Decrease Recently Closed items' })).toBeEnabled();
    expect(screen.getByRole('button', { name: 'Increase Recently Closed items' })).toBeDisabled();
  });

  it('dims and disables the Recently Closed stepper buttons when disabled', () => {
    const onUpdateRecentlyClosed = vi.fn();
    render(
      <CardsSection
        {...createProps({
          recentlyClosed: { enabled: false, limit: 5 },
          onUpdateRecentlyClosed,
        })}
      />,
    );

    const toggle = screen.getByRole('switch', { name: 'Show Recently Closed card' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');

    const decreaseButton = screen.getByRole('button', { name: 'Decrease Recently Closed items' });
    const increaseButton = screen.getByRole('button', { name: 'Increase Recently Closed items' });
    expect(decreaseButton).toBeDisabled();
    expect(increaseButton).toBeDisabled();

    fireEvent.click(decreaseButton);
    fireEvent.click(increaseButton);
    expect(onUpdateRecentlyClosed).not.toHaveBeenCalled();
  });

  it('renders Trending Content disabled by default with dimmed/disabled stepper', () => {
    render(<CardsSection {...createProps()} />);

    const trendingSection = screen.getByRole('region', {
      name: 'Trending Content card settings',
    });
    expect(within(trendingSection).getByText('Trending Content')).toBeVisible();
    expect(
      within(trendingSection).getByText('Top links from the last 10 days (100% local)'),
    ).toBeVisible();

    const toggle = screen.getByRole('switch', { name: 'Show Trending Content card' });
    expect(toggle).toHaveAttribute('aria-checked', 'false');
    expect(screen.getByRole('status', { name: 'Trending Content items count' })).toHaveTextContent(
      '10',
    );
    expect(screen.getByRole('button', { name: 'Decrease Trending Content items' })).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Increase Trending Content items' })).toBeDisabled();
  });

  it('requests history permission synchronously on toggle and enables Trending Content when granted', async () => {
    const deferred: { resolve?: (granted: boolean) => void } = {};
    const onRequestHistoryPermission = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          deferred.resolve = resolve;
        }),
    );
    const onUpdateTrendingContent = vi.fn();

    render(
      <CardsSection
        {...createProps({
          hasHistoryPermission: false,
          onRequestHistoryPermission,
          onUpdateTrendingContent,
        })}
      />,
    );

    fireEvent.click(screen.getByRole('switch', { name: 'Show Trending Content card' }));

    // Must be called synchronously inside the click handler before awaiting anything
    expect(onRequestHistoryPermission).toHaveBeenCalledTimes(1);
    expect(onUpdateTrendingContent).not.toHaveBeenCalled();

    deferred.resolve?.(true);

    await waitFor(() => {
      expect(onUpdateTrendingContent).toHaveBeenCalledWith({ enabled: true });
    });
  });

  it('keeps Trending Content off and shows inline notice when history permission is denied', async () => {
    const onRequestHistoryPermission = vi.fn().mockResolvedValue(false);
    const onUpdateTrendingContent = vi.fn();

    render(
      <CardsSection
        {...createProps({
          hasHistoryPermission: false,
          onRequestHistoryPermission,
          onUpdateTrendingContent,
        })}
      />,
    );

    fireEvent.click(screen.getByRole('switch', { name: 'Show Trending Content card' }));

    expect(
      await screen.findByText(
        'History access is required for Trending Content and stays 100% local.',
      ),
    ).toBeVisible();
    expect(onUpdateTrendingContent).not.toHaveBeenCalled();
    expect(screen.getByRole('switch', { name: 'Show Trending Content card' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
  });

  it('shows hint when saved enabled without permission and allows stepper + revoke when active', () => {
    const onUpdateTrendingContent = vi.fn();
    const onRequestHistoryPermission = vi.fn().mockResolvedValue(true);
    const onRevokeHistoryPermission = vi.fn().mockResolvedValue(undefined);

    const { rerender } = render(
      <CardsSection
        {...createProps({
          trendingContent: { enabled: true, limit: 10 },
          hasHistoryPermission: false,
          onUpdateTrendingContent,
          onRequestHistoryPermission,
          onRevokeHistoryPermission,
        })}
      />,
    );

    expect(screen.getByRole('switch', { name: 'Show Trending Content card' })).toHaveAttribute(
      'aria-checked',
      'false',
    );
    expect(screen.getByText('History access needed — toggle on to enable')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Increase Trending Content items' })).toBeDisabled();
    expect(screen.queryByRole('button', { name: 'Revoke history access' })).not.toBeInTheDocument();

    // Once permission is granted, toggle is ON, stepper works within 1..25, and revoke is available
    rerender(
      <CardsSection
        {...createProps({
          trendingContent: { enabled: true, limit: 10 },
          hasHistoryPermission: true,
          onUpdateTrendingContent,
          onRequestHistoryPermission,
          onRevokeHistoryPermission,
        })}
      />,
    );

    expect(screen.getByRole('switch', { name: 'Show Trending Content card' })).toHaveAttribute(
      'aria-checked',
      'true',
    );
    expect(
      screen.queryByText('History access needed — toggle on to enable'),
    ).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: 'Decrease Trending Content items' }));
    expect(onUpdateTrendingContent).toHaveBeenLastCalledWith({ limit: 9 });

    fireEvent.click(screen.getByRole('button', { name: 'Increase Trending Content items' }));
    expect(onUpdateTrendingContent).toHaveBeenLastCalledWith({ limit: 11 });

    // Toggling off disables directly without calling permission request
    fireEvent.click(screen.getByRole('switch', { name: 'Show Trending Content card' }));
    expect(onUpdateTrendingContent).toHaveBeenLastCalledWith({ enabled: false });
    expect(onRequestHistoryPermission).not.toHaveBeenCalled();

    // Revoke link invokes callback
    fireEvent.click(screen.getByRole('button', { name: 'Revoke history access' }));
    expect(onRevokeHistoryPermission).toHaveBeenCalledOnce();
  });
});
