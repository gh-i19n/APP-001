import {
  ILLUSTRATION_COLOURS as C,
  ILLUSTRATION_STROKE as stroke,
} from "./illustration-colours";

/**
 * A concept moving through milestones toward its objectives. Adapted from
 * GitLab `empty-milestone-md.svg` (MIT; see `illustration-colours.ts`), keeping
 * its winding route and milestone nodes while using an idea marker at the end.
 */
export function ConceptDirectionIllustration({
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
        d="M57 47h37.5c6.904 0 12.5 5.596 12.5 12.5v0c0 6.904-5.596 12.5-12.5 12.5h-45C42.596 72 37 77.596 37 84.5v0C37 91.404 42.596 97 49.5 97H87"
        {...stroke}
      />
      <path d="M90 51l4-4-4-4m-39 58l4-4-4-4" {...stroke} />
      <circle
        cx="47"
        cy="47"
        r="10"
        fill={C.surface}
        stroke={C.stroke}
        strokeWidth={2}
        strokeLinecap="square"
      />
      <circle
        cx="72"
        cy="72"
        r="10"
        fill={C.surface}
        stroke={C.stroke}
        strokeWidth={2}
        strokeLinecap="square"
      />
      <circle
        cx="97"
        cy="97"
        r="10"
        fill={C.accentSubtle}
        stroke={C.stroke}
        strokeWidth={2}
        strokeLinecap="square"
      />
      <path
        d="m97 90 1.8 5.2 5.2 1.8-5.2 1.8L97 104l-1.8-5.2L90 97l5.2-1.8L97 90z"
        fill={C.primary}
      />
    </svg>
  );
}
