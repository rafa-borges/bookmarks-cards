import type { Unsubscribe } from '../types.ts';

export interface ChromeEventLike {
  addListener: (listener: () => void) => void;
  removeListener: (listener: () => void) => void;
}

export function subscribeChromeEvents(
  candidateEvents: readonly (ChromeEventLike | undefined)[],
  listener: () => void,
): Unsubscribe {
  const events = candidateEvents.filter((event): event is ChromeEventLike =>
    Boolean(event?.addListener),
  );
  for (const event of events) {
    event.addListener(listener);
  }
  return () => {
    for (const event of events) {
      event.removeListener(listener);
    }
  };
}
