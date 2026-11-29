import {
  ILLUSTRATION_COLOURS,
  ILLUSTRATION_STROKE,
} from "./illustration-colours";

/**
 * A reviewed document with an approval badge.
 * Adapted from GitLab SVGs `purchase-success-md` (MIT; copyright and permission
 * notice in `illustration-colours.ts`). The receipt edge and sparkles are
 * removed so this represents document approval rather than a purchase.
 */
export function ApprovedDocumentIllustration({
  className,
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 144 144"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <rect width="144" height="144" rx="72" fill={ILLUSTRATION_COLOURS.base} />
      <path
        d="M48.5 36h35l12 11v60h-47V36z"
        fill={ILLUSTRATION_COLOURS.surface}
      />
      <path
        d="M83.5 36h-35v71h31m4-71l12 11m-12-11v11h12m0 0v29m-35 5h14m-14-8h23m-23-8h23m-23-8h23"
        {...ILLUSTRATION_STROKE}
      />
      <circle
        cx="94"
        cy="100"
        r="16"
        fill={ILLUSTRATION_COLOURS.surface}
        {...ILLUSTRATION_STROKE}
      />
      <path
        d="M88.667 100.407l3.137 3.149L99.334 96"
        {...ILLUSTRATION_STROKE}
      />
    </svg>
  );
}
