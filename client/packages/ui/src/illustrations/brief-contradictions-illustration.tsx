import {
  ILLUSTRATION_COLOURS as C,
  ILLUSTRATION_STROKE as stroke,
} from "./illustration-colours";

/**
 * Conflicting brief facts shown as diverging records in a shared panel.
 * Adapted from GitLab `empty-state/empty-embed-panel-md.svg` (MIT; see
 * `illustration-colours.ts`), preserving its panel, graph, and alert badge.
 */
export function BriefContradictionsIllustration({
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
      <path d="M134 113V25H10v96h116a8 8 0 008-8z" fill={C.surface} />
      <path d="M10 62.818V121h116a8 8 0 008-8V25H10v28" {...stroke} />
      <path d="M10 33h124" {...stroke} />
      <g {...stroke}>
        <path d="M72 103l33-15" />
        <circle cx="104" cy="89" r="3" fill={C.warning} />
        <path d="M72 103l-33 5" />
        <circle cx="72" cy="103" r="3" fill={C.warning} />
        <circle cx="40" cy="108" r="3" fill={C.warning} />
        <path d="M105 65L72 92" />
        <circle cx="104" cy="66" r="3" fill={C.surface} />
        <path d="M39 94l33-2" />
        <circle cx="72" cy="92" r="3" fill={C.surface} />
        <circle cx="40" cy="94" r="3" fill={C.surface} />
        <path d="M105 46L72 58" />
        <circle cx="104" cy="46" r="3" fill={C.accentStrong} />
        <path d="M72 58L39 83" />
        <circle cx="72" cy="58" r="3" fill={C.accentStrong} />
        <circle cx="40" cy="82" r="3" fill={C.accentStrong} />
      </g>
      <g stroke={C.stroke}>
        <circle
          cx="40"
          cy="42"
          r="13.929"
          fill={C.warning}
          strokeWidth={2}
          strokeLinecap="square"
        />
        <circle cx="40.05" cy="48" r="0.75" strokeWidth={1.5} />
        <path d="M40.05 35.5v7" {...stroke} />
      </g>
    </svg>
  );
}
