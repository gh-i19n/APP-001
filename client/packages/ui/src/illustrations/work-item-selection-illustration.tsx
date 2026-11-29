import {
  ILLUSTRATION_COLOURS,
  ILLUSTRATION_STROKE,
} from "./illustration-colours";

/**
 * A pointer selecting a work item to inspect. Adapted from GitLab SVGs
 * `empty-issues-md` (MIT; copyright and permission notice in
 * `illustration-colours.ts`).
 */
export function WorkItemSelectionIllustration({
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
      <circle cx="72" cy="72" r="72" fill={ILLUSTRATION_COLOURS.base} />
      <path
        d="M111.843 77.657L86 103.5v-57a4.243 4.243 0 016 0l19.843 19.843a8 8 0 010 11.314z"
        fill={ILLUSTRATION_COLOURS.accentSubtle}
      />
      <rect
        x="45"
        y="37"
        width="43"
        height="70"
        rx="8"
        fill={ILLUSTRATION_COLOURS.surface}
      />
      <path
        d="M88.25 45.314a8.602 8.602 0 014.886 2.444l18.329 18.328a8.64 8.64 0 010 12.22L95 94.77M45 47v-2a8 8 0 018-8h27a8 8 0 018 8v54a8 8 0 01-8 8H53a8 8 0 01-8-8V55"
        {...ILLUSTRATION_STROKE}
      />
    </svg>
  );
}
