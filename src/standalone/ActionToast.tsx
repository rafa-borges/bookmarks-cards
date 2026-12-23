import { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import type {
  SimulatedActionEvent,
  SimulatedController,
} from '../platform/simulated/simulated-platform.ts';

const TOAST_TTL_MS = 4000;
const MAX_VISIBLE_TOASTS = 3;

interface ActionToastProps {
  readonly controller: SimulatedController;
}

export function ActionToast({ controller }: ActionToastProps) {
  const [toasts, setToasts] = useState<SimulatedActionEvent[]>([]);

  useEffect(() => {
    const timers = new Map<number, number>();

    const unsubscribe = controller.subscribeActions((event) => {
      setToasts((prev) => [event, ...prev].slice(0, MAX_VISIBLE_TOASTS));

      const timer = window.setTimeout(() => {
        timers.delete(event.id);
        setToasts((prev) => prev.filter((item) => item.id !== event.id));
      }, TOAST_TTL_MS);
      timers.set(event.id, timer);
    });

    return () => {
      unsubscribe();
      for (const timer of timers.values()) {
        window.clearTimeout(timer);
      }
      timers.clear();
    };
  }, [controller]);

  if (toasts.length === 0 || typeof document === 'undefined') {
    return null;
  }

  return createPortal(
    <div
      role="status"
      aria-live="polite"
      aria-label="Simulated action notifications"
      className="pointer-events-none fixed right-[14px] bottom-[44px] z-[70] flex w-[300px] max-w-[calc(100vw-28px)] flex-col gap-[6px]"
    >
      {toasts.map((toast) => (
        <div
          key={toast.id}
          className="pointer-events-auto flex items-start justify-between gap-[8px] rounded-[6px] border border-accent bg-card-bg px-[10px] py-[8px] font-body text-[11px] leading-[15px] text-card-text shadow-lg"
        >
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-[5px]">
              <span
                aria-hidden="true"
                className="inline-block h-[6px] w-[6px] shrink-0 rounded-full bg-accent"
              />
              <span className="truncate font-heading text-[11px] font-semibold text-header-text">
                {toast.title}
              </span>
            </div>
            <p className="mt-[2px] mb-0 truncate text-[10px] text-text-muted" title={toast.detail}>
              {toast.detail}
            </p>
            {toast.url && (
              <a
                href={toast.url}
                target="_blank"
                rel="noopener noreferrer"
                className="mt-[3px] inline-block text-[10px] font-medium text-accent underline hover:opacity-80"
              >
                Open external URL ↗
              </a>
            )}
          </div>
          <button
            type="button"
            aria-label={`Dismiss ${toast.title}`}
            onClick={() => setToasts((prev) => prev.filter((item) => item.id !== toast.id))}
            className="inline-flex h-[16px] w-[16px] shrink-0 cursor-pointer items-center justify-center rounded-[3px] border-0 bg-transparent p-0 text-[12px] leading-none text-text-muted hover:bg-item-hover-bg hover:text-item-hover-text"
          >
            ×
          </button>
        </div>
      ))}
    </div>,
    document.body,
  );
}
