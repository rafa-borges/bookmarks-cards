import { beforeEach, describe, expect, it } from 'vitest';
import { fakeBrowser } from 'wxt/testing/fake-browser';
import { sessionsToCards } from './sessions-to-cards.ts';

describe('sessionsToCards', () => {
  beforeEach(() => {
    fakeBrowser.reset();
  });

  it('returns null when there are no eligible recently closed tabs', async () => {
    const sessions: chrome.sessions.Session[] = [
      {
        lastModified: 1,
        tab: {
          url: 'chrome://extensions',
          title: 'Extensions',
        } as chrome.tabs.Tab,
      },
      {
        lastModified: 2,
      },
    ];

    const card = await sessionsToCards(async () => sessions);
    expect(card).toBeNull();
  });

  it('filters chrome URLs, limits to 5 items, and trims titles', async () => {
    const sessions: chrome.sessions.Session[] = Array.from({ length: 7 }, (_, i) => ({
      lastModified: i,
      tab: {
        sessionId: `s-${i}`,
        title: `Page ${i + 1} - Site`,
        url: `https://example.com/${i + 1}`,
      } as chrome.tabs.Tab,
    }));
    sessions.unshift({
      lastModified: 99,
      tab: {
        sessionId: 'chrome-tab',
        title: 'New Tab',
        url: 'chrome://newtab',
      } as chrome.tabs.Tab,
    });

    const card = await sessionsToCards(async () => sessions);

    expect(card).not.toBeNull();
    expect(card?.id).toBe('recently-closed');
    expect(card?.name).toBe('Recently Closed');
    expect(card?.items).toHaveLength(5);
    expect(card?.items[0]).toMatchObject({
      id: 's-0',
      name: 'Page 1',
      url: 'https://example.com/1',
    });
    expect(card?.items[4]?.url).toBe('https://example.com/5');
  });
});
