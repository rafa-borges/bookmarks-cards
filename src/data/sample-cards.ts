import type { BookmarkCard, BookmarkCardItem } from '../types/BookmarkCards.ts';

const cardItems: BookmarkCardItem[] = [
  {
    id: 'sample-mail',
    name: 'Mail',
    url: 'https://gmail.com',
    icon: 'https://www.google.com/s2/favicons?domain=https://www.gmail.com/',
  },
  {
    id: 'sample-jira',
    name: 'Jira',
    url: 'https://jira.com',
    icon: 'https://www.google.com/s2/favicons?domain=https://www.jira.com',
  },
  {
    id: 'sample-stackoverflow',
    name: 'Stackoverflow',
    url: 'https://stackoverflow.com',
    icon: 'https://www.google.com/s2/favicons?domain=https://www.stackoverflow.com',
  },
  {
    id: 'sample-looker',
    name: 'Looker',
    url: 'https://looker.com',
    icon: 'https://www.google.com/s2/favicons?domain=https://looker.com',
  },
];

const cards: BookmarkCard[] = [
  {
    id: 'sample-key-links',
    name: 'Key Links',
    items: cardItems,
    isNested: false,
  },
];

for (let i = 0; i < 15; i++) {
  cards.push({
    id: `sample-card-${i + 1}`,
    name: `Some More Links ${i + 1}`,
    items: cardItems,
    isNested: i % 2 === 0,
  });
}

export default cards;
