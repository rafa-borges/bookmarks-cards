import type { TabsProvider } from '../platform/types.ts';
import type { BookmarkCard } from '../types/BookmarkCards.ts';

export async function cardClicked(card: BookmarkCard, tabsProvider: TabsProvider): Promise<void> {
  if (card.items.length === 0) {
    return;
  }

  await tabsProvider.openGroup(
    card.items.map((item) => item.url),
    { title: card.name },
  );
}
