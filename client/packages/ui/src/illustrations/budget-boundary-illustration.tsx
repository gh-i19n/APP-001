import {
  ILLUSTRATION_COLOURS as C,
  ILLUSTRATION_STROKE as stroke,
} from "./illustration-colours";

/**
 * Planned costs measured against an agreed spending ceiling. Adapted from
 * GitLab `empty-state/empty-chart-md.svg` (MIT; see `illustration-colours.ts`),
 * retaining the chart, axes, and filled bars with a clear cap line.
 */
export function BudgetBoundaryIllustration({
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
      <g {...stroke}>
        <path d="M45 96V66h14v30H45zm21 0V57h14v39H66z" fill={C.surface} />
        <path d="M87 96V54h14v34a8 8 0 01-8 8h-6z" fill={C.accentSubtle} />
        <path d="M39 35v70m-3-3h70" />
        <path
          d="M39 50h71"
          stroke={C.primary}
          strokeWidth={2.5}
          strokeDasharray="3 4"
        />
      </g>
      <circle
        cx="110"
        cy="50"
        r="7"
        fill={C.surface}
        stroke={C.stroke}
        strokeWidth={2}
      />
      <path d="M106 50h8" {...stroke} />
    </svg>
  );
}
