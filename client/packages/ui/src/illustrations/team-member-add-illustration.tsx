import { ILLUSTRATION_COLOURS as C } from "./illustration-colours";

/**
 * A teammate ready to be added. Adapted from GitLab `add-user-sm.svg` (MIT;
 * copyright and permission notice in `illustration-colours.ts`).
 */
export function TeamMemberAddIllustration({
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
      <g transform="scale(2)">
        <rect width="72" height="72" rx="36" fill={C.base} />
        <circle cx="36" cy="36" r="24.306" fill={C.surface} />
        <path
          d="M51.553 54.678A24.207 24.207 0 0136 60.306a24.207 24.207 0 01-15.553-5.628l5.571-5.571a8 8 0 015.657-2.343h8.65a8 8 0 015.657 2.343l5.571 5.571z"
          fill={C.accentSubtle}
        />
        <circle
          cx="36"
          cy="33.222"
          r="8.333"
          fill={C.primaryTint}
          stroke={C.stroke}
          strokeWidth="1"
          strokeLinecap="square"
        />
        <path
          d="M20.286 54.571l4.51-4.51a11.429 11.429 0 018.08-3.347h6.247c3.031 0 5.938 1.204 8.081 3.348l4.989 4.985a25 25 0 118.55-15.476"
          stroke={C.stroke}
          strokeWidth="1"
          strokeLinecap="square"
        />
        <circle
          cx="51"
          cy="53"
          r="10"
          fill={C.surface}
          stroke={C.stroke}
          strokeWidth="1"
        />
        <path
          d="M47 53h8m-4-4v8"
          stroke={C.stroke}
          strokeWidth="1"
          strokeLinecap="square"
        />
      </g>
    </svg>
  );
}
