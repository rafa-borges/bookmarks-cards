interface OpenTabIndicatorProps {
  bgClassName: string;
}

export function OpenTabIndicator({ bgClassName }: OpenTabIndicatorProps) {
  return (
    <span
      aria-hidden="true"
      data-open-tab-indicator="true"
      className={`pointer-events-none absolute top-1/2 right-[4px] inline-flex -translate-y-1/2 items-center rounded-[3px] pl-[2px] opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100 ${bgClassName}`}
    >
      <svg
        aria-hidden="true"
        width="11"
        height="11"
        viewBox="0 0 12 12"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M4.5 2.5h5v5" />
        <path d="M9.5 2.5L2.5 9.5" />
      </svg>
    </span>
  );
}
