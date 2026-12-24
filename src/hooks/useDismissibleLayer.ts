import { type RefObject, useEffect } from 'react';

export interface UseDismissibleLayerOptions {
  readonly isOpen: boolean;
  readonly onDismiss: (reason: 'escape' | 'outside') => void;
  readonly refs?: readonly RefObject<Element | null>[];
  readonly closeOnOutsideClick?: boolean;
}

export function useDismissibleLayer({
  isOpen,
  onDismiss,
  refs = [],
  closeOnOutsideClick = true,
}: UseDismissibleLayerOptions): void {
  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onDismiss('escape');
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      const target = event.target as Node;
      if (refs.length > 0 && refs.some((ref) => ref.current?.contains(target))) {
        return;
      }
      onDismiss('outside');
    };

    window.addEventListener('keydown', handleKeyDown);
    if (closeOnOutsideClick) {
      document.addEventListener('mousedown', handlePointerDown);
    }

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      if (closeOnOutsideClick) {
        document.removeEventListener('mousedown', handlePointerDown);
      }
    };
  }, [closeOnOutsideClick, isOpen, onDismiss, refs]);
}
