import type { ReactNode } from "react";
import { cn } from "../lib/utils";
import { PatternedPanel } from "./patterned-panel";

interface ActionBannerProps {
  eyebrow: ReactNode;
  title: ReactNode;
  description: ReactNode;
  illustration: ReactNode;
  actions: ReactNode;
  titleId?: string;
  className?: string;
  children?: ReactNode;
}

/** A next-step message with its illustration, action, and shared quiet pattern. */
export function ActionBanner({
  eyebrow,
  title,
  description,
  illustration,
  actions,
  titleId,
  className,
  children,
}: ActionBannerProps) {
  return (
    <PatternedPanel
      className={cn(
        "@container/action-banner rounded-xl border border-border bg-primary-subtle p-6 sm:p-8",
        className,
      )}
    >
      <div
        className={cn(
          "flex flex-col-reverse gap-5 @sm/action-banner:flex-row @sm/action-banner:items-center",
        )}
      >
        <div className={cn("min-w-0 flex-1")}>
          <p className={cn("text-xs font-medium text-primary")}>{eyebrow}</p>
          <h2
            id={titleId}
            className={cn(
              "mt-3 max-w-3xl text-2xl font-medium tracking-tight text-foreground",
            )}
          >
            {title}
          </h2>
          <p
            className={cn(
              "mt-1 max-w-2xl text-sm font-light leading-relaxed text-foreground-muted",
            )}
          >
            {description}
          </p>
        </div>
        <div
          aria-hidden="true"
          className={cn(
            "size-28 shrink-0 @sm/action-banner:size-36 [&>svg]:size-full",
          )}
        >
          {illustration}
        </div>
      </div>
      <div className={cn("mt-6")}>{actions}</div>
      {children}
    </PatternedPanel>
  );
}
