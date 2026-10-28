import {
  ILLUSTRATION_COLOURS as C,
  ILLUSTRATION_STROKE as stroke,
} from "./illustration-colours";

/**
 * A brief being added to the workspace. Adapted from GitLab
 * `empty-state/empty-artifacts-md.svg` (MIT; see `illustration-colours.ts`),
 * retaining its folder, drop arrow, layered fills, and review badge.
 */
export function DocumentDropIllustration({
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
      <path d="M54 54h58v33a8 8 0 01-8 8H48c4 0 6-3 6-6V54z" fill={C.surface} />
      <path
        d="M101.92 47v7.04H54V89a6 6 0 01-12 0V39h23l7 8h29.92z"
        fill={C.accentSubtle}
      />
      <path
        d="M102 47H72l-7-8H42v50a6 6 0 0012 0V54.04h58V87a8 8 0 01-8 8H60"
        {...stroke}
      />
      <g {...stroke}>
        <path d="M83 67.172v9m4-2l-4 4-4-4" />
        <path d="M73 78v5h20v-5" />
      </g>
      <circle cx="44" cy="95" r="23" fill={C.surface} />
      <path d="M23.155 85.28a23 23 0 104.024-5.966" {...stroke} />
      <path
        d="M36 86h13l5 5v16H36V86z"
        fill={C.accentSubtle}
        stroke={C.stroke}
        strokeWidth={2}
      />
      <path d="M49 86v5h5m-14 5h7m-7 4h7" {...stroke} />
    </svg>
  );
}
