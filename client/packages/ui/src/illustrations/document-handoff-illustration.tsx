import {
  ILLUSTRATION_COLOURS as C,
  ILLUSTRATION_STROKE as stroke,
} from "./illustration-colours";

/**
 * The approved Concept is sent to its client contact. Adapted from GitLab
 * `email-verification-md.svg` and `empty-user-md.svg` (MIT; see
 * `illustration-colours.ts`), retaining the envelope, document, and layered
 * accent shapes with a receiving contact.
 */
export function DocumentHandoffIllustration({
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
        d="M99 53L75 35a8 8 0 00-10 0L41 53a8 8 0 00-3 6v36a8 8 0 008 8h48a8 8 0 008-8V59a8 8 0 00-3-6z"
        fill={C.accentStrong}
      />
      <path
        d="M107 63v-4a8 8 0 00-3-6L77 33a8 8 0 00-10 0L40 53a8 8 0 00-3 6v36a8 8 0 008 8h48a8 8 0 008-8V74"
        {...stroke}
      />
      <rect
        x="43"
        y="43"
        width="58"
        height="58"
        fill={C.surface}
        stroke={C.stroke}
        strokeWidth={2}
      />
      <path
        d="M57 59h30m-30 8h30m-30 8h22"
        stroke={C.accentStrong}
        strokeWidth={2}
        strokeLinecap="square"
      />
      <path
        d="M38 63c0-1 .1-2 .4-3L68 80a8 8 0 009 0l29.2-19c.5 1 .8 2 .8 3v32a8 8 0 01-8 8H46a8 8 0 01-8-8V63z"
        fill={C.accentSubtle}
      />
      <path d="M38 61l30 20a8 8 0 009 0l29-19" {...stroke} />
      <path
        d="M104 82h12m0 0-5-5m5 5-5 5"
        stroke={C.primary}
        strokeWidth={2}
        strokeLinecap="square"
      />
      <circle cx="121" cy="82" r="14" fill={C.surface} />
      <circle
        cx="121"
        cy="78"
        r="5"
        fill={C.primaryTint}
        stroke={C.stroke}
        strokeWidth={2}
        strokeLinecap="square"
      />
      <path
        d="M113 92l2-2a8.5 8.5 0 0112 0l2 2"
        stroke={C.stroke}
        strokeWidth={2}
        strokeLinecap="square"
      />
      <path
        d="M19.9 129.4a1 1 0 01-1.8 0l-2.5-4.6a1 1 0 00-.4-.4l-4.6-2.5a1 1 0 010-1.8l4.6-2.5a1 1 0 00.4-.4l2.5-4.6a1 1 0 011.8 0l2.5 4.6a1 1 0 00.4.4l4.6 2.5a1 1 0 010 1.8l-4.6 2.5a1 1 0 00-.4.4z"
        fill={C.surface}
        stroke={C.stroke}
        strokeWidth={2}
      />
    </svg>
  );
}
