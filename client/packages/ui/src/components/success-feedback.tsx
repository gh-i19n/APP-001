import type { ReactNode } from "react";
import { DocumentsCompleteIllustration } from "../illustrations/documents-complete-illustration";
import { cn } from "../lib/utils";

/** Shared visual confirmation used inside completed workflow dialogs. */
export function SuccessFeedback({
  title,
  description,
  illustration = <DocumentsCompleteIllustration />,
  children,
  className,
  illustrationClassName,
}: {
  readonly title: string;
  readonly description: string;
  readonly illustration?: ReactNode;
  readonly children?: ReactNode;
  readonly className?: string;
  readonly illustrationClassName?: string;
}) {
  return (
    <div
      aria-hidden="true"
      className={cn("flex flex-col items-center gap-6 text-center", className)}
    >
      <div
        className={cn(
          "size-28 shrink-0 [&>svg]:size-full",
          illustrationClassName,
        )}
      >
        {illustration}
      </div>
      <div className="flex flex-col items-center gap-2">
        <h2 className="m-0 text-xl font-semibold leading-none text-foreground">
          {title}
        </h2>
        <p className="m-0 max-w-sm text-sm text-foreground-muted">
          {description}
        </p>
      </div>
      {children}
    </div>
  );
}
