import { act, fireEvent, renderHook } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BookmarkSpace } from '../types/BookmarkCards.ts';
import { useSpaceNavigation } from './useSpaceNavigation.ts';

const fixtureSpaces: BookmarkSpace[] = [
  { id: 'main', name: 'Main', isMain: true, cards: [] },
  { id: 'archive', name: 'Archive', isMain: false, cards: [] },
  { id: 'work', name: 'Work', isMain: false, cards: [] },
];

describe('useSpaceNavigation', () => {
  afterEach(() => {
    vi.useRealTimers();
    document.body.innerHTML = '';
  });

  it('defaults to Main with no slide direction and tracks direction when selecting spaces', () => {
    const { result } = renderHook(() => useSpaceNavigation(fixtureSpaces));

    expect(result.current.activeSpace.id).toBe('main');
    expect(result.current.slideDirection).toBe('none');

    act(() => {
      result.current.selectSpace('work');
    });
    expect(result.current.activeSpace.id).toBe('work');
    expect(result.current.slideDirection).toBe('next');

    act(() => {
      result.current.selectSpace('archive');
    });
    expect(result.current.activeSpace.id).toBe('archive');
    expect(result.current.slideDirection).toBe('prev');
  });

  it('switches spaces with ArrowLeft, ArrowRight, and 1-9 keys and clamps at boundaries', () => {
    const { result } = renderHook(() => useSpaceNavigation(fixtureSpaces));

    // At first space, ArrowLeft stays on Main
    fireEvent.keyDown(window, { key: 'ArrowLeft' });
    expect(result.current.activeSpace.id).toBe('main');

    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(result.current.activeSpace.id).toBe('archive');
    expect(result.current.slideDirection).toBe('next');

    fireEvent.keyDown(window, { key: '3' });
    expect(result.current.activeSpace.id).toBe('work');
    expect(result.current.slideDirection).toBe('next');

    // At last space, ArrowRight stays on Work
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(result.current.activeSpace.id).toBe('work');

    fireEvent.keyDown(window, { key: '1' });
    expect(result.current.activeSpace.id).toBe('main');
    expect(result.current.slideDirection).toBe('prev');
  });

  it('ignores keyboard shortcuts when modifier keys are held, disabled, or a dialog is open', () => {
    const { result, rerender } = renderHook(
      ({ disabled }) => useSpaceNavigation(fixtureSpaces, { disabled }),
      { initialProps: { disabled: false } },
    );

    fireEvent.keyDown(window, { key: '2', metaKey: true });
    fireEvent.keyDown(window, { key: 'ArrowRight', ctrlKey: true });
    fireEvent.keyDown(window, { key: 'ArrowRight', altKey: true });
    expect(result.current.activeSpace.id).toBe('main');

    // Open dialog blocks navigation
    const dialog = document.createElement('div');
    dialog.setAttribute('role', 'dialog');
    document.body.appendChild(dialog);
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(result.current.activeSpace.id).toBe('main');
    dialog.remove();

    // Disabled flag blocks navigation
    rerender({ disabled: true });
    fireEvent.keyDown(window, { key: 'ArrowRight' });
    expect(result.current.activeSpace.id).toBe('main');
  });

  it('handles horizontal trackpad wheel swipes with cooldown and ignores vertical scrolls', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date('2026-12-14T00:00:00Z'));

    const { result } = renderHook(() => useSpaceNavigation(fixtureSpaces));

    // Vertical scroll should be ignored
    fireEvent.wheel(window, { deltaX: 10, deltaY: 120 });
    expect(result.current.activeSpace.id).toBe('main');

    // Horizontal swipe right-to-left (positive deltaX) moves to next space
    fireEvent.wheel(window, { deltaX: 35, deltaY: 2 });
    expect(result.current.activeSpace.id).toBe('main');
    fireEvent.wheel(window, { deltaX: 35, deltaY: 2 });
    expect(result.current.activeSpace.id).toBe('archive');
    expect(result.current.slideDirection).toBe('next');

    // Momentum immediately after should be ignored during cooldown
    fireEvent.wheel(window, { deltaX: 80, deltaY: 0 });
    expect(result.current.activeSpace.id).toBe('archive');

    // After cooldown expires, reverse swipe returns to Main
    act(() => {
      vi.advanceTimersByTime(500);
    });
    fireEvent.wheel(window, { deltaX: -70, deltaY: 0 });
    expect(result.current.activeSpace.id).toBe('main');
    expect(result.current.slideDirection).toBe('prev');
  });

  it('falls back to Main if the active space is removed on refresh', () => {
    const { result, rerender } = renderHook(({ spaces }) => useSpaceNavigation(spaces), {
      initialProps: { spaces: fixtureSpaces },
    });

    act(() => {
      result.current.selectSpace('archive');
    });
    expect(result.current.activeSpace.id).toBe('archive');

    rerender({ spaces: [fixtureSpaces[0] as BookmarkSpace] });
    expect(result.current.activeSpace.id).toBe('main');
  });
});
