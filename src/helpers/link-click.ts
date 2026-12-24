import type { MouseEvent } from 'react';
import type { OpenTabTarget } from './open-tabs.ts';

const BLOCKED_PROTOCOLS = new Set(['javascript:', 'vbscript:', 'data:']);
const ALLOWED_PROTOCOLS = new Set([
  'http:',
  'https:',
  'chrome:',
  'chrome-extension:',
  'edge:',
  'about:',
  'file:',
  'ftp:',
  'mailto:',
]);

export function isSafeBookmarkHref(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) {
    return false;
  }

  try {
    const parsed = new URL(trimmed);
    const protocol = parsed.protocol.toLowerCase();
    if (BLOCKED_PROTOCOLS.has(protocol)) {
      return false;
    }
    return ALLOWED_PROTOCOLS.has(protocol);
  } catch {
    return false;
  }
}

export function getSafeHref(rawUrl: string): string {
  return isSafeBookmarkHref(rawUrl) ? rawUrl : '#';
}

export function isPlainLeftClick(
  event: Pick<MouseEvent, 'button' | 'metaKey' | 'ctrlKey' | 'shiftKey' | 'altKey'>,
): boolean {
  return event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey;
}

export interface HandleBookmarkLinkClickParams {
  readonly event: MouseEvent<HTMLAnchorElement>;
  readonly url: string;
  readonly title: string;
  readonly openTab?: OpenTabTarget;
  readonly onSwitchToTab?: (
    target: OpenTabTarget,
    fallbackUrl: string,
    title?: string,
  ) => void | Promise<void>;
  readonly onOpenLink?: (url: string, title: string) => boolean | undefined;
  readonly onBeforeNavigate?: () => void;
}

export function handleBookmarkLinkClick({
  event,
  url,
  title,
  openTab,
  onSwitchToTab,
  onOpenLink,
  onBeforeNavigate,
}: HandleBookmarkLinkClickParams): void {
  if (!isSafeBookmarkHref(url)) {
    event.preventDefault();
    return;
  }

  if (!isPlainLeftClick(event)) {
    return;
  }

  if (openTab && onSwitchToTab) {
    event.preventDefault();
    onBeforeNavigate?.();
    void onSwitchToTab(openTab, url, title);
  } else if (onOpenLink && onOpenLink(url, title) !== false) {
    event.preventDefault();
    onBeforeNavigate?.();
  }
}
