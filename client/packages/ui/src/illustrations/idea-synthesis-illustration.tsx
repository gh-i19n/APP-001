import {
  ILLUSTRATION_COLOURS as C,
  ILLUSTRATION_STROKE as stroke,
} from "./illustration-colours";

/**
 * A reviewed brief becomes a clear idea. Adapted from GitLab's
 * `empty-ai-catalog-md.svg` (MIT; see `illustration-colours.ts` for the
 * attribution), retaining its layered document, circular base, and spark
 * details while replacing the catalog glyph with an idea bulb.
 */
export function IdeaSynthesisIllustration({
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

      <path d="M35 39h31l11 11v52H35V39z" fill={C.accentSubtle} />
      <path
        d="M72 39H38a5 5 0 00-5 5v54a5 5 0 005 5h39V50L72 39z"
        fill={C.surface}
      />
      <path
        d="M72 39v11h11M72 39H38a5 5 0 00-5 5v54a5 5 0 005 5h39V50"
        {...stroke}
      />
      <path d="M72 39l11 11H72V39z" fill={C.accentSubtle} {...stroke} />
      <path
        d="M43 62h23m-23 8h19m-19 8h14"
        stroke={C.accentStrong}
        strokeWidth={2}
        strokeLinecap="square"
      />

      <path d="M73 76h8m-3-4 4 4-4 4" {...stroke} />

      <path
        d="M103 43c-12.15 0-22 9.85-22 22 0 7.1 3.36 13.42 8.58 17.43 2.83 2.17 4.42 5.06 4.42 8.07V92h18v-1.5c0-3.01 1.59-5.9 4.42-8.07A21.93 21.93 0 00125 65c0-12.15-9.85-22-22-22z"
        fill={C.surface}
        {...stroke}
      />
      <path d="M96 98h14m-12 5h10m-8 5h6" {...stroke} />
      <path
        d="M103 54l3.2 7.3 7.8 3.2-7.8 3.2L103 75l-3.2-7.3L92 64.5l7.8-3.2L103 54z"
        fill={C.primary}
      />
      <path d="M103 34v4m-19 4 3 3m35-7-3 4" {...stroke} />
      <path
        d="M57 31l1.6 3.4L62 36l-3.4 1.6L57 41l-1.6-3.4L52 36l3.4-1.6L57 31z"
        fill={C.primary}
      />
    </svg>
  );
}
