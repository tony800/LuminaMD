import React from 'react';

interface IconProps {
  size?: number;
  style?: React.CSSProperties;
  className?: string;
}

/** Classic M↓ Markdown badge icon */
export function MarkdownIcon({ size = 15, style, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
      className={className}
    >
      <rect x="2.5" y="4.5" width="19" height="15" rx="2.5" />
      <path d="M6.5 15V9l3 3.5L12.5 9v6" />
      <path d="M17.5 9v6" />
      <path d="M15.5 13l2 2 2-2" />
    </svg>
  );
}

/** Flowchart topology icon (two boxes connected by orthogonal arrow) */
export function FlowchartIcon({ size = 15, style, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.9"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
      className={className}
    >
      <rect x="3" y="3.5" width="8" height="6" rx="1.5" />
      <rect x="13" y="14.5" width="8" height="6" rx="1.5" />
      <path d="M11 6.5h4a2 2 0 0 1 2 2v6" />
      <path d="M15 12.5l2 2 2-2" />
    </svg>
  );
}

/** Geometric Whiteboard / Diagram canvas icon (square + circle + triangle) */
export function WhiteboardIcon({ size = 15, style, className }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.85"
      strokeLinecap="round"
      strokeLinejoin="round"
      style={style}
      className={className}
    >
      <rect x="3" y="3.5" width="9.5" height="9.5" rx="1.5" />
      <circle cx="16.5" cy="15.5" r="4.8" />
      <path d="M6.5 15.5L3 21h7L6.5 15.5z" />
    </svg>
  );
}

/** Table: Insert Row Above (horizontal bar highlighted with +) */
export function RowInsertAboveIcon({ size = 15 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="11" width="18" height="4.5" rx="1" />
      <rect x="3" y="17.5" width="18" height="3.5" rx="1" opacity="0.45" />
      <path d="M12 2.5v5.5" stroke="var(--accent)" strokeWidth="2.1" />
      <path d="M9.2 5.2h5.6" stroke="var(--accent)" strokeWidth="2.1" />
    </svg>
  );
}

/** Table: Insert Row Below */
export function RowInsertBelowIcon({ size = 15 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="18" height="3.5" rx="1" opacity="0.45" />
      <rect x="3" y="8.5" width="18" height="4.5" rx="1" />
      <path d="M12 16v5.5" stroke="var(--accent)" strokeWidth="2.1" />
      <path d="M9.2 18.8h5.6" stroke="var(--accent)" strokeWidth="2.1" />
    </svg>
  );
}

/** Table: Delete Current Row (horizontal row highlighted with red ×) */
export function RowDeleteIcon({ size = 15 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3.5" width="18" height="3.5" rx="1" opacity="0.35" />
      <rect
        x="3"
        y="9.5"
        width="13"
        height="5"
        rx="1"
        stroke="var(--danger)"
        fill="rgba(220, 38, 38, 0.12)"
      />
      <rect x="3" y="17" width="18" height="3.5" rx="1" opacity="0.35" />
      <path d="M18.2 10l3.3 4m0-4l-3.3 4" stroke="var(--danger)" strokeWidth="2" />
    </svg>
  );
}

/** Table: Insert Column Left */
export function ColInsertLeftIcon({ size = 15 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="11" y="3" width="4.5" height="18" rx="1" />
      <rect x="17.5" y="3" width="3.5" height="18" rx="1" opacity="0.45" />
      <path d="M5.2 9.2v5.6" stroke="var(--accent)" strokeWidth="2.1" />
      <path d="M2.5 12h5.5" stroke="var(--accent)" strokeWidth="2.1" />
    </svg>
  );
}

/** Table: Insert Column Right */
export function ColInsertRightIcon({ size = 15 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3" y="3" width="3.5" height="18" rx="1" opacity="0.45" />
      <rect x="8.5" y="3" width="4.5" height="18" rx="1" />
      <path d="M18.8 9.2v5.6" stroke="var(--accent)" strokeWidth="2.1" />
      <path d="M16 12h5.5" stroke="var(--accent)" strokeWidth="2.1" />
    </svg>
  );
}

/** Table: Delete Current Column (vertical column highlighted with red ×) */
export function ColDeleteIcon({ size = 15 }: IconProps) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.8"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <rect x="3.5" y="3" width="3.5" height="18" rx="1" opacity="0.35" />
      <rect
        x="9.5"
        y="3"
        width="5"
        height="13"
        rx="1"
        stroke="var(--danger)"
        fill="rgba(220, 38, 38, 0.12)"
      />
      <rect x="17" y="3" width="3.5" height="18" rx="1" opacity="0.35" />
      <path d="M10 18.2l4 3.3m0-3.3l-4 3.3" stroke="var(--danger)" strokeWidth="2" />
    </svg>
  );
}
