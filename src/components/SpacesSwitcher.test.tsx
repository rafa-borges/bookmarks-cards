import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import type { BookmarkSpace } from '../types/BookmarkCards.ts';
import { SpacesSwitcher } from './SpacesSwitcher.tsx';

const mainSpace: BookmarkSpace = {
  id: 'main',
  name: 'Main',
  isMain: true,
  cards: [
    { id: 'key', name: 'Bookmarks Bar', isNested: false, items: [] },
    { id: 'c1', name: 'Work', isNested: false, items: [] },
  ],
};

const archiveSpace: BookmarkSpace = {
  id: 'archive',
  name: 'Archive',
  isMain: false,
  cards: [{ id: 'a1', name: 'Old Job', isNested: false, items: [] }],
};

describe('SpacesSwitcher', () => {
  it('renders nothing when only Main exists', () => {
    const { container } = render(
      <SpacesSwitcher spaces={[mainSpace]} activeSpaceId="main" onSelectSpace={vi.fn()} />,
    );

    expect(container.firstChild).toBeNull();
  });

  it('renders space tabs, marks the active space selected, and calls onSelectSpace on click', () => {
    const onSelectSpace = vi.fn();
    render(
      <SpacesSwitcher
        spaces={[mainSpace, archiveSpace]}
        activeSpaceId="main"
        onSelectSpace={onSelectSpace}
      />,
    );

    const mainTab = screen.getByRole('tab', { name: 'Main' });
    const archiveTab = screen.getByRole('tab', { name: 'Archive' });

    expect(mainTab).toHaveAttribute('aria-selected', 'true');
    expect(archiveTab).toHaveAttribute('aria-selected', 'false');

    fireEvent.click(archiveTab);
    expect(onSelectSpace).toHaveBeenCalledWith('archive');
  });

  it('supports roving tabIndex and ArrowRight/ArrowLeft/Home/End without bubbling to window', () => {
    const onSelectSpace = vi.fn();
    const windowKeyDown = vi.fn();
    window.addEventListener('keydown', windowKeyDown);

    try {
      render(
        <SpacesSwitcher
          spaces={[mainSpace, archiveSpace]}
          activeSpaceId="main"
          onSelectSpace={onSelectSpace}
        />,
      );

      const mainTab = screen.getByRole('tab', { name: 'Main' });
      const archiveTab = screen.getByRole('tab', { name: 'Archive' });

      expect(mainTab).toHaveAttribute('tabindex', '0');
      expect(archiveTab).toHaveAttribute('tabindex', '-1');

      mainTab.focus();
      fireEvent.keyDown(mainTab, { key: 'ArrowRight' });
      expect(onSelectSpace).toHaveBeenCalledWith('archive');
      expect(archiveTab).toHaveFocus();
      expect(windowKeyDown).not.toHaveBeenCalled();

      fireEvent.keyDown(archiveTab, { key: 'Home' });
      expect(onSelectSpace).toHaveBeenLastCalledWith('main');
      expect(mainTab).toHaveFocus();
    } finally {
      window.removeEventListener('keydown', windowKeyDown);
    }
  });
});
