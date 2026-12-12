import { describe, expect, it } from 'vitest';
import { formatRelativeTime, getDomain, isNoiseUrl, normalizeUrl } from './url-normalize.ts';

describe('url-normalize', () => {
  it('normalizes trailing slashes, hashes, and tracking query params', () => {
    expect(
      normalizeUrl('https://Example.com/docs/guide/?utm_source=slack&b=2&a=1&fbclid=xyz#intro'),
    ).toBe('https://example.com/docs/guide?a=1&b=2');
  });

  it('canonicalizes Google Docs and Figma URLs by document/file ID', () => {
    expect(normalizeUrl('https://docs.google.com/document/d/abc123/edit?tab=t.0#heading=h.1')).toBe(
      'https://docs.google.com/document/d/abc123',
    );
    expect(
      normalizeUrl('https://www.figma.com/design/fileKey99/Design-System?node-id=1-2&t=abc'),
    ).toBe('https://www.figma.com/design/fileKey99');
  });

  it('canonicalizes Google Calendar, Gmail, and Google Drive views to avoid duplicates', () => {
    expect(normalizeUrl('https://calendar.google.com/')).toBe('https://calendar.google.com');
    expect(normalizeUrl('https://calendar.google.com/calendar/u/0/r')).toBe(
      'https://calendar.google.com',
    );
    expect(normalizeUrl('https://calendar.google.com/calendar/u/0/r/week/2026/12/14')).toBe(
      'https://calendar.google.com',
    );
    expect(normalizeUrl('https://calendar.google.com/calendar/u/0/r/eventedit/xyz')).toBe(
      'https://calendar.google.com',
    );
    expect(normalizeUrl('https://calendar.google.com/calendar/u/1/r/week/2026/12/14')).toBe(
      'https://calendar.google.com/calendar/u/1',
    );

    expect(normalizeUrl('https://gmail.com')).toBe('https://mail.google.com');
    expect(normalizeUrl('https://mail.google.com/mail/u/0/#inbox')).toBe('https://mail.google.com');
    expect(normalizeUrl('https://mail.google.com/mail/u/1/#sent')).toBe(
      'https://mail.google.com/mail/u/1',
    );

    expect(normalizeUrl('https://drive.google.com/drive/u/0/my-drive')).toBe(
      'https://drive.google.com',
    );
    expect(normalizeUrl('https://drive.google.com/drive/u/0/folders/folder123?usp=sharing')).toBe(
      'https://drive.google.com/drive/folders/folder123',
    );
  });

  it('rejects non-http(s) URLs', () => {
    expect(normalizeUrl('chrome://extensions')).toBeNull();
    expect(normalizeUrl('not a url')).toBeNull();
  });

  it('identifies noisy/transient URLs', () => {
    expect(isNoiseUrl('http://localhost:8989/callback?code=123')).toBe(true);
    expect(isNoiseUrl('https://accounts.google.com/o/oauth2/auth')).toBe(true);
    expect(isNoiseUrl('https://www.google.com/search?q=vitest')).toBe(true);
    expect(isNoiseUrl('https://example.com/oauth/callback')).toBe(true);
    expect(isNoiseUrl('https://github.com/rafa-borges/bookmarks-cards')).toBe(false);
  });

  it('extracts clean domains and formats relative timestamps', () => {
    expect(getDomain('https://www.github.com/org/repo')).toBe('github.com');
    const now = 1_700_000_000_000;
    expect(formatRelativeTime(now - 30 * 60_000, now)).toBe('30m ago');
    expect(formatRelativeTime(now - 5 * 3_600_000, now)).toBe('5h ago');
    expect(formatRelativeTime(now - 4 * 86_400_000, now)).toBe('4d ago');
  });
});
