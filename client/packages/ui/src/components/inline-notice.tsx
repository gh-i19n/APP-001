import { cn } from "../lib/utils";
import * as React from "react";

type InlineNoticeTone = "ok" | "warn" | "risk" | "info" | "neutral";

const toneClasses: Record<InlineNoticeTone, string> = {
  ok: "border-success/40 bg-success-subtle",
  warn: "border-warning/40 bg-warning-subtle",
  risk: "border-danger/40 bg-danger-subtle",
  info: "border-info-blue/40 bg-info-blue-subtle",
  neutral: "border-border bg-surface-subtle",
};

const iconClasses: Record<InlineNoticeTone, string> = {
  ok: "text-success",
  warn: "text-warning",
  risk: "text-danger",
  info: "text-info-blue",
  neutral: "text-foreground-muted",
};

const titleClasses: Record<InlineNoticeTone, string> = {
  ok: "text-success",
  warn: "text-warning",
  risk: "text-danger",
  info: "text-info-blue",
  neutral: "text-foreground",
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
  actions,
  role,
  ...properties
}: Omit<React.ComponentProps<"div">, "title"> & {
  readonly tone?: InlineNoticeTone;
  readonly icon?: React.ReactNode;
  readonly title?: React.ReactNode;
  readonly actions?: React.ReactNode;
}) {
  return (
    <div
      className={cn(
        "flex w-full flex-col gap-4 rounded-xl border px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between",
        toneClasses[tone],
        className,
      )}
      role={role ?? (tone === "risk" ? "alert" : undefined)}
      {...properties}
    >
      <div className="flex min-w-0 items-start gap-3">
        {icon ? (
          <span className={cn("mt-0.5 shrink-0", iconClasses[tone])}>
            {icon}
          </span>
        ) : null}
        <div className="min-w-0">
          {title ? (
            <div
              className={cn("font-semibold tracking-tight", titleClasses[tone])}
            >
              {title}
            </div>
          ) : null}
          {children ? (
            <div
              className={cn(
                title ? "mt-1 text-xs text-foreground-muted" : "text-sm",
              )}
            >
              {children}
            </div>
          ) : null}
        </div>
      </div>
      {actions ? (
        <div
          className={cn(
            "flex shrink-0 flex-wrap items-center gap-2 sm:justify-end",
            icon ? "pl-7 sm:pl-0" : undefined,
          )}
        >
          {actions}
        </div>
      ) : null}
    </div>
  );
}

function InlineNoticeDescription({
  children,
  ...properties
}: React.ComponentProps<"p">) {
  return <p {...properties}>{children}</p>;
}

export { InlineNotice, InlineNoticeDescription, type InlineNoticeTone };
