import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import {
  MAX_DYNAMIC_CARD_ITEMS,
  MIN_DYNAMIC_CARD_ITEMS,
} from '../../helpers/extension-settings.ts';
import { CardsSection } from './CardsSection.tsx';

describe('CardsSection', () => {
  it('renders Recently Closed controls with toggle and item count stepper', () => {
    render(
      <CardsSection
        recentlyClosed={{ enabled: true, limit: 5 }}
        onUpdateRecentlyClosed={vi.fn()}
      />,
    );

    expect(screen.getByText('Recently Closed')).toBeVisible();
    expect(screen.getByText('Recently closed tabs card on Main')).toBeVisible();
    expect(screen.getByText('Items to show')).toBeVisible();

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
    const { rerender } = render(
      <CardsSection
        recentlyClosed={{ enabled: true, limit: 5 }}
        onUpdateRecentlyClosed={onUpdateRecentlyClosed}
      />,
    );

    fireEvent.click(screen.getByRole('switch', { name: 'Show Recently Closed card' }));
    expect(onUpdateRecentlyClosed).toHaveBeenCalledWith({ enabled: false });

    rerender(
      <CardsSection
        recentlyClosed={{ enabled: false, limit: 5 }}
        onUpdateRecentlyClosed={onUpdateRecentlyClosed}
      />,
    );

    fireEvent.click(screen.getByRole('switch', { name: 'Show Recently Closed card' }));
    expect(onUpdateRecentlyClosed).toHaveBeenCalledWith({ enabled: true });
  });

  it('increments and decrements item limit within 1..25 bounds', () => {
    const onUpdateRecentlyClosed = vi.fn();
    const { rerender } = render(
      <CardsSection
        recentlyClosed={{ enabled: true, limit: 5 }}
        onUpdateRecentlyClosed={onUpdateRecentlyClosed}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Decrease Recently Closed items' }));
    expect(onUpdateRecentlyClosed).toHaveBeenLastCalledWith({ limit: 4 });

    fireEvent.click(screen.getByRole('button', { name: 'Increase Recently Closed items' }));
    expect(onUpdateRecentlyClosed).toHaveBeenLastCalledWith({ limit: 6 });

    // Lower bound: 1 disables decrease
    rerender(
      <CardsSection
        recentlyClosed={{ enabled: true, limit: MIN_DYNAMIC_CARD_ITEMS }}
        onUpdateRecentlyClosed={onUpdateRecentlyClosed}
      />,
    );
    const decreaseAtMin = screen.getByRole('button', { name: 'Decrease Recently Closed items' });
    const increaseAtMin = screen.getByRole('button', { name: 'Increase Recently Closed items' });
    expect(decreaseAtMin).toBeDisabled();
    expect(increaseAtMin).toBeEnabled();

    // Upper bound: 25 disables increase
    rerender(
      <CardsSection
        recentlyClosed={{ enabled: true, limit: MAX_DYNAMIC_CARD_ITEMS }}
        onUpdateRecentlyClosed={onUpdateRecentlyClosed}
      />,
    );
    const decreaseAtMax = screen.getByRole('button', { name: 'Decrease Recently Closed items' });
    const increaseAtMax = screen.getByRole('button', { name: 'Increase Recently Closed items' });
    expect(decreaseAtMax).toBeEnabled();
    expect(increaseAtMax).toBeDisabled();
  });

  it('dims and disables the stepper buttons when Recently Closed is disabled', () => {
    const onUpdateRecentlyClosed = vi.fn();
    render(
      <CardsSection
        recentlyClosed={{ enabled: false, limit: 5 }}
        onUpdateRecentlyClosed={onUpdateRecentlyClosed}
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
});
