import {
  ILLUSTRATION_COLOURS as C,
  ILLUSTRATION_STROKE as stroke,
} from "./illustration-colours";

/**
 * A delivery package ready to be created. Adapted from GitLab
 * `empty-package-md.svg`, with its software mark replaced by a checklist
 * (MIT; see `illustration-colours.ts`).
 */
export function DeliveryPackageIllustration({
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
      <path d="M53 44h38l16 14H37l16-14z" fill={C.accentSubtle} />
      <path d="M107 59v33a8 8 0 01-8 8H37V59h70z" fill={C.surface} />
      <path d="M107 60v-2L91 44H53L37 58v42h62a8 8 0 008-8V66" {...stroke} />
      <rect x="54" y="66" width="36" height="27" fill={C.surface} />
      <rect x="54" y="66" width="36" height="27" {...stroke} />
      <path
        d="M59 72l1.5 1.5L63 71m4 1h17M59 80l1.5 1.5L63 79m4 1h17M59 88h3m4 0h14"
        {...stroke}
      />
      <path d="M37 59h70M72 44v16" {...stroke} />
    </svg>
  );
}
