// @vitest-environment node
import type { MouseEvent } from 'react';
import { describe, expect, it, vi } from 'vitest';
import {
  getSafeHref,
  handleBookmarkLinkClick,
  isPlainLeftClick,
  isSafeBookmarkHref,
} from './link-click.ts';

function createClickEvent(overrides: Partial<MouseEvent<HTMLAnchorElement>> = {}) {
  const preventDefault = vi.fn();
  const event = {
    button: 0,
    metaKey: false,
    ctrlKey: false,
    shiftKey: false,
    altKey: false,
    preventDefault,
    ...overrides,
  } as unknown as MouseEvent<HTMLAnchorElement>;
  return { event, preventDefault };
}

describe('link-click helpers', () => {
  describe('isSafeBookmarkHref / getSafeHref', () => {
    it('allows standard safe URL schemes', () => {
      expect(isSafeBookmarkHref('https://example.com')).toBe(true);
      expect(isSafeBookmarkHref('http://localhost:3000/app')).toBe(true);
      expect(isSafeBookmarkHref('chrome://settings')).toBe(true);
      expect(isSafeBookmarkHref('chrome-extension://abc/newtab.html')).toBe(true);
      expect(isSafeBookmarkHref('mailto:user@example.com')).toBe(true);
      expect(getSafeHref('https://example.com')).toBe('https://example.com');
    });

    it('blocks dangerous schemes and invalid URLs', () => {
      expect(isSafeBookmarkHref('javascript:alert(1)')).toBe(false);
      expect(isSafeBookmarkHref('  JavaScript:void(0)')).toBe(false);
      expect(isSafeBookmarkHref('vbscript:msgbox(1)')).toBe(false);
      expect(isSafeBookmarkHref('data:text/html,<script>alert(1)</script>')).toBe(false);
      expect(isSafeBookmarkHref('')).toBe(false);
      expect(isSafeBookmarkHref('not a valid url')).toBe(false);
      expect(getSafeHref('javascript:alert(1)')).toBe('#');
    });
  });

  describe('isPlainLeftClick', () => {
    it('returns true only for unmodified primary button clicks', () => {
      expect(
        isPlainLeftClick({
          button: 0,
          metaKey: false,
          ctrlKey: false,
          shiftKey: false,
          altKey: false,
        }),
      ).toBe(true);
      expect(
        isPlainLeftClick({
          button: 1,
          metaKey: false,
          ctrlKey: false,
          shiftKey: false,
          altKey: false,
        }),
      ).toBe(false);
      expect(
        isPlainLeftClick({
          button: 0,
          metaKey: true,
          ctrlKey: false,
          shiftKey: false,
          altKey: false,
        }),
      ).toBe(false);
      expect(
        isPlainLeftClick({
          button: 0,
          metaKey: false,
          ctrlKey: true,
          shiftKey: false,
          altKey: false,
        }),
      ).toBe(false);
    });
  });

  describe('handleBookmarkLinkClick', () => {
    it('prevents navigation for unsafe URLs without invoking callbacks', () => {
      const { event, preventDefault } = createClickEvent();
      const onOpenLink = vi.fn();
      const onSwitchToTab = vi.fn();

      handleBookmarkLinkClick({
        event,
        url: 'javascript:alert(1)',
        title: 'Bad',
        onOpenLink,
        onSwitchToTab,
      });

      expect(preventDefault).toHaveBeenCalledOnce();
      expect(onOpenLink).not.toHaveBeenCalled();
      expect(onSwitchToTab).not.toHaveBeenCalled();
    });

    it('switches to open tab with title and calls onBeforeNavigate on plain left click', () => {
      const { event, preventDefault } = createClickEvent();
      const onSwitchToTab = vi.fn();
      const onBeforeNavigate = vi.fn();

      handleBookmarkLinkClick({
        event,
        url: 'https://example.com',
        title: 'Example',
        openTab: { tabId: 4, windowId: 1 },
        onSwitchToTab,
        onBeforeNavigate,
      });

      expect(preventDefault).toHaveBeenCalledOnce();
      expect(onBeforeNavigate).toHaveBeenCalledOnce();
      expect(onSwitchToTab).toHaveBeenCalledWith(
        { tabId: 4, windowId: 1 },
        'https://example.com',
        'Example',
      );
    });

    it('intercepts plain left click when onOpenLink does not return false', () => {
      const { event, preventDefault } = createClickEvent();
      const onOpenLink = vi.fn(() => true);
      const onBeforeNavigate = vi.fn();

      handleBookmarkLinkClick({
        event,
        url: 'https://example.com',
        title: 'Example',
        onOpenLink,
        onBeforeNavigate,
      });

      expect(preventDefault).toHaveBeenCalledOnce();
      expect(onBeforeNavigate).toHaveBeenCalledOnce();
      expect(onOpenLink).toHaveBeenCalledWith('https://example.com', 'Example');
    });

    it('preserves native navigation when onOpenLink returns false or modifier key is pressed', () => {
      const plain = createClickEvent();
      const onOpenLink = vi.fn(() => false);
      const onBeforeNavigate = vi.fn();

      handleBookmarkLinkClick({
        event: plain.event,
        url: 'https://example.com',
        title: 'Example',
        onOpenLink,
        onBeforeNavigate,
      });

      expect(plain.preventDefault).not.toHaveBeenCalled();
      expect(onBeforeNavigate).not.toHaveBeenCalled();

      const modified = createClickEvent({ metaKey: true });
      const onOpenLink2 = vi.fn(() => true);
      handleBookmarkLinkClick({
        event: modified.event,
        url: 'https://example.com',
        title: 'Example',
        onOpenLink: onOpenLink2,
      });

      expect(modified.preventDefault).not.toHaveBeenCalled();
      expect(onOpenLink2).not.toHaveBeenCalled();
    });
  });
});
