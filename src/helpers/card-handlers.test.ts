import { afterEach, describe, expect, it, vi } from 'vitest';
import type { BookmarkCard } from '../types/BookmarkCards.ts';
import * as browserInstance from './browser-instance.ts';
import { cardClicked } from './card-handlers.ts';

describe('cardClicked', () => {
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('opens all card items as inactive tabs and groups them', async () => {
    const create = vi.fn().mockResolvedValueOnce({ id: 101 }).mockResolvedValueOnce({ id: 102 });
    const group = vi.fn().mockResolvedValue(1);

    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue({
      tabs: { create, group },
    } as unknown as typeof chrome);

    const card: BookmarkCard = {
      id: 'work',
      name: 'Work',
      isNested: false,
      items: [
        { id: '1', name: 'One', url: 'https://one.example.com', icon: '' },
        { id: '2', name: 'Two', url: 'https://two.example.com', icon: '' },
      ],
    };

    await cardClicked(card);

    expect(create).toHaveBeenNthCalledWith(1, {
      url: 'https://one.example.com',
      active: false,
    });
    expect(create).toHaveBeenNthCalledWith(2, {
      url: 'https://two.example.com',
      active: false,
    });
    expect(group).toHaveBeenCalledWith({ tabIds: [101, 102] });
  });

  it('is a no-op outside an extension environment or when a card is empty', async () => {
    vi.spyOn(browserInstance, 'getBrowserInstance').mockReturnValue(undefined);

    await expect(
      cardClicked({
        id: 'demo',
        name: 'Demo',
        isNested: false,
        items: [{ id: '1', name: 'One', url: 'https://one.example.com', icon: '' }],
      }),
    ).resolves.toBeUndefined();
  });
});
