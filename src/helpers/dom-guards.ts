export function isEditableTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) {
    return false;
  }
  const tagName = target.tagName;
  const contentEditable = target.getAttribute('contenteditable');
  return (
    tagName === 'INPUT' ||
    tagName === 'TEXTAREA' ||
    tagName === 'SELECT' ||
    target.isContentEditable ||
    contentEditable === '' ||
    contentEditable === 'true'
  );
}

export function hasOpenOverlay(): boolean {
  return Boolean(document.querySelector('[role="dialog"], [role="menu"]'));
}
