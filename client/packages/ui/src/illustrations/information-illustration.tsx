import {
  ILLUSTRATION_COLOURS,
  ILLUSTRATION_STROKE,
} from "./illustration-colours";

/**
 * Information marker using GitLab's `status-nothing-md` status medallion
 * (MIT; licence in `illustration-colours.ts`) and Eventorch's semantic tokens.
 */
export function InformationIllustration({ className }: { className?: string }) {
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
      <circle cx="72" cy="72" r="34.688" fill={ILLUSTRATION_COLOURS.surface} />
      <circle
        cx="72"
        cy="72"
        r="24.306"
        fill={ILLUSTRATION_COLOURS.infoSubtle}
      />
      <path
        d="M106.688 72A34.692 34.692 0 0172 106.687a34.69 34.69 0 01-32.047-21.413A34.688 34.688 0 11106.687 72h.001z"
        {...ILLUSTRATION_STROKE}
        strokeDasharray="6 6"
      />
      <circle cx="72" cy="62.5" r="2" fill={ILLUSTRATION_COLOURS.stroke} />
      <path d="M72 70v18" {...ILLUSTRATION_STROKE} />
    </svg>
  );
}
