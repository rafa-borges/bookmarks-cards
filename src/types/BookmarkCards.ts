import { getBrowserInstance } from '../helpers/browser-instance.ts';

export interface BookmarkCardItem {
  readonly id: string;
  readonly name: string;
  readonly url: string;
  readonly icon: string;
}

export interface BookmarkCard {
  readonly id: string;
  readonly name: string;
  readonly items: readonly BookmarkCardItem[];
  readonly isNested: boolean;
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
