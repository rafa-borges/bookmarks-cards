import type { BookmarkCard } from '../types/BookmarkCards.ts';
import { getBrowserInstance } from './browser-instance.ts';

export async function cardClicked(card: BookmarkCard): Promise<void> {
  const browser = getBrowserInstance();
  if (!browser?.tabs?.create || card.items.length === 0) {
    return;
  }

  const createdTabs = await Promise.all(
    card.items.map((cardItem) => browser.tabs.create({ url: cardItem.url, active: false })),
  );

  const tabIds = createdTabs
    .map((tab) => tab.id)
    .filter((id): id is number => typeof id === 'number');

  if (tabIds.length > 0 && browser.tabs.group) {
    const [firstTabId, ...restTabIds] = tabIds;
    if (firstTabId !== undefined) {
      await browser.tabs.group({ tabIds: [firstTabId, ...restTabIds] });
    }
  }
}
