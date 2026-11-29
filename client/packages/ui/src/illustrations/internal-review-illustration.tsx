import {
  ILLUSTRATION_COLOURS as C,
  ILLUSTRATION_STROKE as stroke,
} from "./illustration-colours";

/**
 * A reviewer checks the Concept document before approval. Adapted from GitLab
 * `purchase-success-md.svg` and `empty-user-md.svg` (MIT; see
 * `illustration-colours.ts`), retaining the layered sheet and person motif.
 */
export function InternalReviewIllustration({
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
      <rect width="144" height="144" rx="72" fill={C.base} />
      <path
        d="M51 30h39l12 11v63l-7-4-7 4-7-4-7 4-7-4-7 4-7-4-7 4V30z"
        fill={C.surface}
      />
      <path d="M90 30v11h12" fill={C.surface} />
      <path
        d="M90 30H51v77l7-4 7 4 7-4 7 4 7-4 7 4 7-4m-10-77 12 11m-12-11v11h12m0 0v26M61 58h14m-14-8h23M61 42h23M61 66h23"
        {...stroke}
      />
      <rect
        x="61"
        y="75"
        width="8"
        height="8"
        fill={C.accentSubtle}
        stroke={C.stroke}
        strokeWidth={2}
      />
      <path d="M75 79h9" stroke={C.accentStrong} strokeWidth={2} />
      <circle cx="42" cy="88" r="23" fill={C.surface} />
      <path
        d="M25 103l5.8-5.8a11.4 11.4 0 018.1-3.3h5a11.4 11.4 0 018.1 3.3l5.8 5.8a23 23 0 01-32.8 0z"
        fill={C.accentSubtle}
      />
      <circle
        cx="42"
        cy="82"
        r="8"
        fill={C.primaryTint}
        stroke={C.stroke}
        strokeWidth={2}
        strokeLinecap="square"
      />
      <path
        d="M25 103l5.8-5.8a11.4 11.4 0 018.1-3.3h5a11.4 11.4 0 018.1 3.3l5.8 5.8a23 23 0 11-32.8 0z"
        {...stroke}
      />
      <path
        d="M114 47l2 5.5 5.5 2-5.5 2-2 5.5-2-5.5-5.5-2 5.5-2 2-5.5z"
        fill={C.accentStrong}
      />
    </svg>
  );
}
