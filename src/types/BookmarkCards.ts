import { getBrowserInstance } from '../helpers/browser-instance.ts';

export interface BookmarkCardItem {
  readonly id: string;
  readonly name: string;
  readonly url: string;
  readonly icon: string;
  readonly dateAdded?: number;
  readonly parentId?: string;
  readonly index?: number;
  readonly badge?: string;
  readonly tooltip?: string;
}

export interface BookmarkCard {
  readonly id: string;
  readonly name: string;
  readonly items: readonly BookmarkCardItem[];
  readonly isNested: boolean;
  readonly isVirtual?: boolean;
}

export interface BookmarkSpace {
  readonly id: string;
  readonly name: string;
  readonly isMain: boolean;
  readonly cards: readonly BookmarkCard[];
}

export function getFaviconUrl(pageUrl: string): string {
  const browser = getBrowserInstance();
  if (!pageUrl || !browser?.runtime?.getURL) {
    return '';
  }

  const url = new URL(browser.runtime.getURL('/_favicon/'));
  url.searchParams.set('pageUrl', pageUrl);
  url.searchParams.set('size', '32');
  return url.toString();
}
