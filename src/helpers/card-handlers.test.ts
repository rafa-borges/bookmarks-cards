// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createTestPlatform } from '../test/test-platform.tsx';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import { cardClicked } from './card-handlers.ts';

describe('cardClicked', () => {
  it('opens all card items as a group via TabsProvider', async () => {
    const openGroup = vi.fn().mockResolvedValue(undefined);
    const { platform } = createTestPlatform({
      overrides: {
        tabs: {
          interceptPlainLinkClicks: false,
          queryOpenTabs: vi.fn().mockResolvedValue({ tabs: [] }),
          subscribe: () => () => {},
          openLink: vi.fn().mockResolvedValue(undefined),
          openGroup,
          switchToTab: vi.fn().mockResolvedValue(undefined),
        },
      },
    });

    const card: BookmarkCard = {
      id: 'work',
      name: 'Work',
      isNested: false,
      items: [
        { id: '1', name: 'One', url: 'https://one.example.com', icon: '' },
        { id: '2', name: 'Two', url: 'https://two.example.com', icon: '' },
      ],
    };

    await cardClicked(card, platform.tabs);

    expect(openGroup).toHaveBeenCalledWith(['https://one.example.com', 'https://two.example.com'], {
      title: 'Work',
    });
  });

  it('is a no-op when a card is empty', async () => {
    const openGroup = vi.fn().mockResolvedValue(undefined);
    const { platform } = createTestPlatform({
      overrides: {
        tabs: {
          interceptPlainLinkClicks: false,
          queryOpenTabs: vi.fn().mockResolvedValue({ tabs: [] }),
          subscribe: () => () => {},
          openLink: vi.fn().mockResolvedValue(undefined),
          openGroup,
          switchToTab: vi.fn().mockResolvedValue(undefined),
        },
      },
    });

    await cardClicked(
      {
        id: 'empty',
        name: 'Empty',
        isNested: false,
        items: [],
      },
      platform.tabs,
    );

    expect(openGroup).not.toHaveBeenCalled();
  });
});
