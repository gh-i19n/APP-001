import { cn } from "../lib/utils";
import * as React from "react";

type InlineNoticeTone = "ok" | "warn" | "risk" | "info" | "neutral";

const toneClasses: Record<InlineNoticeTone, string> = {
  ok: "border-success/20 bg-success-subtle",
  warn: "border-warning/20 bg-warning-subtle",
  risk: "border-danger/20 bg-danger-subtle",
  info: "border-primary/20 bg-primary-subtle",
  neutral: "border-border bg-surface-subtle",
};

const iconClasses: Record<InlineNoticeTone, string> = {
  ok: "text-success",
  warn: "text-warning",
  risk: "text-danger",
  info: "text-primary",
  neutral: "text-foreground-muted",
};

/**
 * Persistent contextual guidance for a page, panel, or dialog. Use transient
 * toasts for the result of an action; use this component when the message or
 * recovery action must remain available until its underlying state changes.
 */
function InlineNotice({
  className,
  tone = "info",
  icon,
  title,
  children,
  role,
  ...properties
}: Omit<React.ComponentProps<"div">, "title"> & {
  readonly tone?: InlineNoticeTone;
  readonly icon?: React.ReactNode;
  readonly title?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex w-full items-start gap-3 rounded-lg border px-4 py-3 text-sm",
        toneClasses[tone],
        className,
      )}
      role={role ?? (tone === "risk" ? "alert" : undefined)}
      {...properties}
    >
      {icon ? (
        <span className={cn("mt-0.5 shrink-0", iconClasses[tone])}>{icon}</span>
      ) : null}
      <div className="min-w-0 flex-1">
        {title ? (
          <div className="font-medium tracking-tight text-foreground">
            {title}
          </div>
        ) : null}
        {children ? (
          <div className={cn(title ? "mt-1" : undefined)}>{children}</div>
        ) : null}
      </div>
    </div>
  );
}

function InlineNoticeDescription({
  children,
  ...properties
}: React.ComponentProps<"p">) {
  return <p {...properties}>{children}</p>;
}

export {
  InlineNotice,
  InlineNoticeDescription,
  type InlineNoticeTone,
};
