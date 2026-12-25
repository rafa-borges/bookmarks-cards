import { fireEvent, render, screen } from '@testing-library/react';
import { useRef, useState } from 'react';
import { describe, expect, it } from 'vitest';
import { useFocusTrap } from './useFocusTrap.ts';

function ModalHarness() {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);

  useFocusTrap({
    isOpen,
    containerRef: dialogRef,
    returnFocusRef: triggerRef,
  });

  return (
    <div>
      <button ref={triggerRef} type="button" onClick={() => setIsOpen(true)}>
        Open modal
      </button>
      isOpen && (
      <div ref={dialogRef} role="dialog" aria-modal="true" tabIndex={-1}>
        <button type="button">First</button>
        <button type="button" onClick={() => setIsOpen(false)}>
          Close modal
        </button>
      </div>
      )
    </div>
  );
}

describe('useFocusTrap', () => {
  it('moves focus inside on open, traps Tab/Shift+Tab, and restores focus on close', () => {
    render(<ModalHarness />);

    const trigger = screen.getByRole('button', { name: 'Open modal' });
    trigger.focus();
    fireEvent.click(trigger);

    const first = screen.getByRole('button', { name: 'First' });
    const close = screen.getByRole('button', { name: 'Close modal' });
    expect(first).toHaveFocus();

    // Shift+Tab from first wraps to last
    fireEvent.keyDown(document, { key: 'Tab', shiftKey: true });
    expect(close).toHaveFocus();

    // Tab from last wraps to first
    fireEvent.keyDown(document, { key: 'Tab' });
    expect(first).toHaveFocus();

    // Closing restores focus to trigger
    fireEvent.click(close);
    expect(trigger).toHaveFocus();
  });
});
