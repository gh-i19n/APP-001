import { ILLUSTRATION_COLOURS } from "./illustration-colours";

/**
 * A plan with completed and upcoming tasks, for guiding the next action.
 * Adapted from GitLab SVGs `empty-todos-md` (MIT; copyright and permission
 * notice in `illustration-colours.ts`).
 */
export function PlanningChecklistIllustration({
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
        d="M85 117a26.998 26.998 0 0027-27"
        stroke={ILLUSTRATION_COLOURS.stroke}
        strokeWidth={2}
        strokeLinecap="square"
      />
      <path
        d="M53 46.08h-9V107h42l9-9H53V46.08z"
        fill={ILLUSTRATION_COLOURS.accentSubtle}
      />
      <path
        d="M53 46h-9v61h39.486a6 6 0 004.277-1.793L89 103.95"
        stroke={ILLUSTRATION_COLOURS.stroke}
        strokeWidth={2}
        strokeLinecap="square"
      />
      <path
        d="M53 37h35l12 11v42a8 8 0 01-8 8H53V37z"
        fill={ILLUSTRATION_COLOURS.surface}
      />
      <path
        d="M88 37H53v61h39a8 8 0 008-8V55.5M88 37v11h12v-.5L88 37z"
        stroke={ILLUSTRATION_COLOURS.stroke}
        strokeWidth={2}
        strokeLinecap="square"
      />
      <path
        d="M75 84h10m-10-4h16M75 70h8m-8-4h16"
        stroke={ILLUSTRATION_COLOURS.accentStrong}
        strokeWidth={2}
        strokeLinecap="square"
      />
      <path
        d="M75 56h15m-15-4h7"
        stroke={ILLUSTRATION_COLOURS.stroke}
        strokeWidth={2}
        strokeLinecap="square"
      />
      <path
        d="M61 58v-8h8v8h-8z"
        fill={ILLUSTRATION_COLOURS.primary}
        stroke={ILLUSTRATION_COLOURS.stroke}
        strokeWidth={2}
        strokeLinecap="square"
      />
      <path
        d="M61 72v-8h8v8h-8zm0 14v-8h8v8h-8z"
        stroke={ILLUSTRATION_COLOURS.accentStrong}
        strokeWidth={2}
        strokeLinecap="square"
      />
    </svg>
  );
}
