import { useEffect, useRef, useState } from 'react';
import type { WhatsNewAction, WhatsNewRelease } from '../data/whats-new.ts';

interface WhatsNewPopoverProps {
  versionLabel: string;
  releases: readonly WhatsNewRelease[];
  helpUrl?: string;
  onAction: (action: WhatsNewAction) => void;
}

export function WhatsNewPopover({
  versionLabel,
  releases,
  helpUrl,
  onAction,
}: WhatsNewPopoverProps) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!isOpen) {
      return;
    }

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setIsOpen(false);
      }
    };

    const handlePointerDown = (event: MouseEvent) => {
      if (!containerRef.current?.contains(event.target as Node)) {
        setIsOpen(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    document.addEventListener('mousedown', handlePointerDown);

    return () => {
      window.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('mousedown', handlePointerDown);
    };
  }, [isOpen]);

  const latestRelease = releases[0];
  if (!latestRelease) {
    return <span>{versionLabel}</span>;
  }

  return (
    <div ref={containerRef} className="relative inline-flex items-center">
      <button
        type="button"
        onClick={() => setIsOpen((open) => !open)}
        aria-haspopup="dialog"
        aria-expanded={isOpen}
        aria-label={`What's new (${versionLabel})`}
        title="What's new"
        className="cursor-pointer rounded-[3px] border-0 bg-transparent px-[3px] py-[1px] text-left text-[10px] leading-[15px] text-text-muted transition-colors hover:bg-card-bg hover:text-card-text"
      >
        {versionLabel}
      </button>

      {isOpen && (
        <div
          role="dialog"
          aria-label={`What's new in version ${latestRelease.version}`}
          className="absolute bottom-full left-0 z-50 mb-[6px] w-[324px] rounded-[6px] border-2 border-accent bg-card-bg p-[10px] text-card-text shadow-lg"
        >
          <div className="mb-[8px] flex items-center justify-between gap-[6px]">
            <span className="text-[9px] font-semibold tracking-wider text-text-muted uppercase">
              What&apos;s new
            </span>
            <div className="inline-flex items-center gap-[4px]">
              {helpUrl && (
                <a
                  href={helpUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => setIsOpen(false)}
                  aria-label="Getting started documentation"
                  title="Getting started documentation"
                  className="inline-flex h-[18px] w-[18px] items-center justify-center rounded-[4px] text-[11px] leading-none no-underline transition-colors hover:bg-item-hover-bg"
                >
                  ℹ️
                </a>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                aria-label="Close what's new"
                className="inline-flex h-[18px] w-[18px] cursor-pointer items-center justify-center rounded-[4px] border-0 bg-transparent p-0 text-[13px] leading-none text-text-muted transition-colors hover:bg-item-hover-bg hover:text-item-hover-text"
              >
                ×
              </button>
            </div>
          </div>

          <div className="flex flex-col gap-[8px]">
            {releases.map((release, index) => {
              const isLatest = index === 0;
              const { action } = release;

              return (
                <section
                  key={release.version}
                  className={isLatest ? '' : 'border-t border-card-border pt-[8px]'}
                >
                  <div className="mb-[5px] flex items-center justify-between gap-[6px]">
                    <span
                      className={`rounded-[4px] px-[5px] py-[1px] font-heading text-[10px] leading-[14px] font-semibold ${
                        isLatest
                          ? 'bg-header-bg text-header-text'
                          : 'border border-card-border bg-card-bg text-text-muted'
                      }`}
                    >
                      v{release.version}
                    </span>

                    {action &&
                      (action.type === 'external-link' ? (
                        <a
                          href={action.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          onClick={() => setIsOpen(false)}
                          className="cursor-pointer rounded-[4px] bg-header-bg px-[7px] py-[2px] font-heading text-[10px] leading-[14px] font-semibold text-header-text no-underline transition-colors hover:bg-header-hover-bg hover:text-header-hover-text"
                        >
                          {action.label}
                        </a>
                      ) : (
                        <button
                          type="button"
                          onClick={() => {
                            setIsOpen(false);
                            onAction(action);
                          }}
                          className="cursor-pointer rounded-[4px] border-0 bg-header-bg px-[7px] py-[2px] font-heading text-[10px] leading-[14px] font-semibold text-header-text transition-colors hover:bg-header-hover-bg hover:text-header-hover-text"
                        >
                          {action.label}
                        </button>
                      ))}
                  </div>

                  <ul className="m-0 list-none space-y-[4px] p-0 text-[11px] leading-[15px] text-card-text">
                    {release.highlights.map((highlight) => (
                      <li key={highlight} className="flex items-start gap-[6px]">
                        <span
                          aria-hidden="true"
                          className={`shrink-0 font-bold ${isLatest ? 'text-accent' : 'text-text-muted'}`}
                        >
                          •
                        </span>
                        <span className={isLatest ? 'text-card-text' : 'text-text-muted'}>
                          {highlight}
                        </span>
                      </li>
                    ))}
                  </ul>
                </section>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
}
