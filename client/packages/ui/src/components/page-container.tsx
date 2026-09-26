import { cn } from "../lib/utils";
import * as React from "react";

type PageContainerElement = "div" | "section" | "main";

export interface PageContainerProperties
  extends React.ComponentProps<"div"> {
  /** Semantic wrapper; defaults to `div`. */
  readonly as?: PageContainerElement;
}

/**
 * PageContainer — the single shared page-width shell.
 *
 * Every workspace and portal page shares the same width and responsive inset.
 * Vertical rhythm stays per page via `className`.
 */
function PageContainer({
  as,
  className,
  ...properties
}: PageContainerProperties) {
  const Tag = (as ?? "div") as "div";
  return (
    <Tag
      data-slot="page-container"
      className={cn(
        "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-5 pb-16 pt-8",
        className,
      )}
      {...properties}
    />
  );
}

export { PageContainer };
