import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { MAIN_SPACE_ID, MAIN_SPACE_NAME } from '../helpers/bookmarks-to-cards.ts';
import type { BookmarkSpace } from '../types/BookmarkCards.ts';

export type SpaceSlideDirection = 'next' | 'prev' | 'none';

const SWIPE_THRESHOLD_PX = 60;
const SWIPE_COOLDOWN_MS = 450;
const SWIPE_IDLE_RESET_MS = 150;
const SWIPE_MIN_DELTA_X = 4;
const SWIPE_HORIZONTAL_RATIO = 1.2;

const FALLBACK_MAIN_SPACE: BookmarkSpace = {
  id: MAIN_SPACE_ID,
  name: MAIN_SPACE_NAME,
  isMain: true,
  cards: [],
};

interface UseSpaceNavigationOptions {
  disabled?: boolean;
}

interface UseSpaceNavigationResult {
  activeSpace: BookmarkSpace;
  activeIndex: number;
  slideDirection: SpaceSlideDirection;
  selectSpace: (spaceId: string) => void;
  stepSpace: (delta: -1 | 1) => void;
}

function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  return (
    tagName === 'INPUT' ||
    tagName === 'TEXTAREA' ||
    tagName === 'SELECT' ||
    target.isContentEditable
  );
}

function hasOpenOverlay(): boolean {
  return Boolean(document.querySelector('[role="dialog"], [role="menu"]'));
}

export function useSpaceNavigation(
  spaces: readonly BookmarkSpace[],
  options: UseSpaceNavigationOptions = {},
): UseSpaceNavigationResult {
  const { disabled = false } = options;
  const [selectedSpaceId, setSelectedSpaceId] = useState<string>(MAIN_SPACE_ID);
  const [slideDirection, setSlideDirection] = useState<SpaceSlideDirection>('none');

  const activeIndex = useMemo(() => {
    const idx = spaces.findIndex((space) => space.id === selectedSpaceId);
    return Math.max(idx, 0);
  }, [selectedSpaceId, spaces]);

  const activeSpace = spaces[activeIndex] ?? FALLBACK_MAIN_SPACE;

  // Keep refs fresh for event listeners without re-subscribing on every space switch
  const spacesRef = useRef(spaces);
  spacesRef.current = spaces;
  const activeIndexRef = useRef(activeIndex);
  activeIndexRef.current = activeIndex;

  // Reset stored selection cleanly if the active space was removed
  useEffect(() => {
    if (spaces.length > 0 && !spaces.some((space) => space.id === selectedSpaceId)) {
      setSelectedSpaceId(spaces[0]?.id ?? MAIN_SPACE_ID);
      setSlideDirection('none');
    }
  }, [selectedSpaceId, spaces]);

  const selectSpace = useCallback((spaceId: string) => {
    const currentSpaces = spacesRef.current;
    const nextIndex = currentSpaces.findIndex((space) => space.id === spaceId);
    if (nextIndex < 0 || nextIndex === activeIndexRef.current) {
      return;
    }

    setSlideDirection(nextIndex > activeIndexRef.current ? 'next' : 'prev');
    setSelectedSpaceId(spaceId);
  }, []);

  const stepSpace = useCallback((delta: -1 | 1) => {
    const currentSpaces = spacesRef.current;
    const nextIndex = activeIndexRef.current + delta;
    if (nextIndex < 0 || nextIndex >= currentSpaces.length) {
      return;
    }

    const nextSpace = currentSpaces[nextIndex];
    if (!nextSpace) {
      return;
    }

    setSlideDirection(delta > 0 ? 'next' : 'prev');
    setSelectedSpaceId(nextSpace.id);
  }, []);

  const hasMultipleSpaces = spaces.length > 1;

  // Keyboard shortcuts: ArrowLeft / ArrowRight and 1-9
  useEffect(() => {
    if (!hasMultipleSpaces || disabled) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (
        event.defaultPrevented ||
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        isEditableTarget(event.target) ||
        hasOpenOverlay()
      ) {
        return;
      }

      if (event.key === 'ArrowRight') {
        event.preventDefault();
        stepSpace(1);
        return;
      }

      if (event.key === 'ArrowLeft') {
        event.preventDefault();
        stepSpace(-1);
        return;
      }

      if (/^[1-9]$/.test(event.key)) {
        const targetIndex = Number(event.key) - 1;
        const targetSpace = spacesRef.current[targetIndex];
        if (targetSpace) {
          event.preventDefault();
          selectSpace(targetSpace.id);
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [disabled, hasMultipleSpaces, selectSpace, stepSpace]);

  // Trackpad two-finger horizontal swipe navigation
  useEffect(() => {
    if (!hasMultipleSpaces || disabled) {
      return;
    }

    let accumulatedX = 0;
    let lastEventTime = 0;
    let cooldownUntil = 0;

    const handleWheel = (event: WheelEvent) => {
      if (event.ctrlKey || hasOpenOverlay()) {
        return;
      }

      const absX = Math.abs(event.deltaX);
      const absY = Math.abs(event.deltaY);
      if (absX < SWIPE_MIN_DELTA_X || absX <= absY * SWIPE_HORIZONTAL_RATIO) {
        return;
      }

      const now = Date.now();
      if (now < cooldownUntil) {
        return;
      }

      if (
        now - lastEventTime > SWIPE_IDLE_RESET_MS ||
        Math.sign(event.deltaX) !== Math.sign(accumulatedX)
      ) {
        accumulatedX = 0;
      }
      lastEventTime = now;
      accumulatedX += event.deltaX;

      if (accumulatedX >= SWIPE_THRESHOLD_PX) {
        accumulatedX = 0;
        cooldownUntil = now + SWIPE_COOLDOWN_MS;
        stepSpace(1);
      } else if (accumulatedX <= -SWIPE_THRESHOLD_PX) {
        accumulatedX = 0;
        cooldownUntil = now + SWIPE_COOLDOWN_MS;
        stepSpace(-1);
      }
    };

    window.addEventListener('wheel', handleWheel, { passive: true });
    return () => window.removeEventListener('wheel', handleWheel);
  }, [disabled, hasMultipleSpaces, stepSpace]);

  return {
    activeSpace,
    activeIndex,
    slideDirection,
    selectSpace,
    stepSpace,
  };
}
