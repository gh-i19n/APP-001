import {
  ILLUSTRATION_COLOURS,
  ILLUSTRATION_STROKE,
} from "./illustration-colours";

/**
 * A path through milestones, for planning progress and next steps.
 * Adapted from GitLab SVGs `milestone-sm` (MIT; copyright and permission
 * notice in `illustration-colours.ts`).
 */
export function ProgressMilestonesIllustration({
  className,
}: {
  className?: string;
}) {
  return (
    <svg
      viewBox="0 0 72 72"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
      focusable="false"
      className={className}
    >
      <rect width="72" height="72" rx="36" fill={ILLUSTRATION_COLOURS.base} />
      <path
        d="M27.25 21H49.5a7.5 7.5 0 017.5 7.5v0a7.5 7.5 0 01-7.5 7.5h-26a7.5 7.5 0 00-7.5 7.5v0a7.5 7.5 0 007.5 7.5h21.25"
        {...ILLUSTRATION_STROKE}
      />
      <path
        d="M45.5 23.5L48 21l-2.5-2.5m-22 35L26 51l-2.5-2.5"
        {...ILLUSTRATION_STROKE}
      />
      <circle
        cx="22"
        cy="21"
        r="6"
        fill={ILLUSTRATION_COLOURS.surface}
        {...ILLUSTRATION_STROKE}
      />
      <circle
        cx="36"
        cy="36"
        r="6"
        fill={ILLUSTRATION_COLOURS.surface}
        {...ILLUSTRATION_STROKE}
      />
      <circle
        cx="51"
        cy="51"
        r="6"
        fill={ILLUSTRATION_COLOURS.accentStrong}
        {...ILLUSTRATION_STROKE}
      />
    </svg>
  );
}
