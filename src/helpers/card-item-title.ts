export function cardItemTitle(title: string | undefined): string {
  if (!title) {
    return '';
  }

  const lastSeparator = Math.max(title.lastIndexOf('-'), title.lastIndexOf('|'));
  if (lastSeparator <= 0) {
    return title.trim();
  }

  return title.substring(0, lastSeparator).trim();
}
