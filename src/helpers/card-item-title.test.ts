// @vitest-environment node
import { describe, expect, it } from 'vitest';
import { cardItemTitle } from './card-item-title.ts';

describe('cardItemTitle', () => {
  it('returns empty string for undefined or empty titles', () => {
    expect(cardItemTitle(undefined)).toBe('');
    expect(cardItemTitle('')).toBe('');
  });

  it('returns trimmed title when no separator exists', () => {
    expect(cardItemTitle('Bookmarks Cards')).toBe('Bookmarks Cards');
    expect(cardItemTitle('  Simple Title  ')).toBe('Simple Title');
  });

  it('strips suffix after the last dash or pipe separator', () => {
    expect(cardItemTitle('Pull Requests - GitHub')).toBe('Pull Requests');
    expect(cardItemTitle('Docs | WXT Framework')).toBe('Docs');
    expect(cardItemTitle('A - B | Site Name')).toBe('A - B');
  });

  it('does not chop characters when there is no space before the separator', () => {
    expect(cardItemTitle('Foo-Bar')).toBe('Foo');
    expect(cardItemTitle('a|b')).toBe('a');
  });
});
