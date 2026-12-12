import type { WhatsNewAction, WhatsNewRelease } from '../data/whats-new.ts';

interface WhatsNewBarProps {
  release: WhatsNewRelease;
  onDismiss: () => void;
  onAction: (action: WhatsNewAction) => void;
}

export function WhatsNewBar({ release, onDismiss, onAction }: WhatsNewBarProps) {
  const { action } = release;

  return (
    <aside
      aria-label={`What's new in version ${release.version}`}
      className="mb-[8px] flex min-h-[34px] items-center justify-between gap-[10px] rounded-[6px] border border-accent bg-card-bg px-[10px] py-[4px] text-card-text"
    >
      <div className="flex min-w-0 flex-1 items-center gap-[8px]">
        <span className="shrink-0 rounded-[4px] bg-header-bg px-[6px] py-[2px] font-heading text-[11px] leading-[16px] font-semibold tracking-[var(--tracking-heading)] text-header-text">
          New in v{release.version}
        </span>
        <span
          title={release.summary}
          className="min-w-0 truncate text-[length:var(--size-item)] leading-[var(--leading-item)] [font-weight:var(--weight-item)] tracking-[var(--tracking-item)] text-card-text"
        >
          {release.summary}
        </span>
      </div>

      <div className="flex shrink-0 items-center gap-[6px]">
        {action?.type === 'external-link' && (
          <a
            href={action.url}
            target="_blank"
            rel="noopener noreferrer"
            onClick={onDismiss}
            className="cursor-pointer rounded-[4px] bg-header-bg px-[8px] py-[2px] font-heading text-[11px] leading-[18px] font-semibold text-header-text no-underline transition-colors hover:bg-header-hover-bg hover:text-header-hover-text"
          >
            {action.label}
          </a>
        )}
        {action && action.type !== 'external-link' && (
          <button
            type="button"
            onClick={() => {
              onDismiss();
              onAction(action);
            }}
            className="cursor-pointer rounded-[4px] border-0 bg-header-bg px-[8px] py-[2px] font-heading text-[11px] leading-[18px] font-semibold text-header-text transition-colors hover:bg-header-hover-bg hover:text-header-hover-text"
          >
            {action.label}
          </button>
        )}
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss announcement"
          className="inline-flex h-[22px] w-[22px] cursor-pointer items-center justify-center rounded-[4px] border-0 bg-transparent p-0 text-[14px] leading-none text-text-muted transition-colors hover:bg-item-hover-bg hover:text-item-hover-text"
        >
          ×
        </button>
      </div>
    </aside>
  );
}
