import { Icon } from "@eventorch/icons";
import * as React from "react";
import { cn } from "../lib/utils";

type InlineNoticeTone = "success" | "warning" | "danger" | "info" | "neutral";

const toneClasses: Record<InlineNoticeTone, string> = {
  success: "border-success/40 bg-success-subtle",
  warning: "border-warning/40 bg-warning-subtle",
  danger: "border-danger/40 bg-danger-subtle",
  info: "border-info-blue/40 bg-info-blue-subtle",
  neutral: "border-border bg-surface-subtle",
};

const iconClasses: Record<InlineNoticeTone, string> = {
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info-blue",
  neutral: "text-foreground",
};

const titleClasses: Record<InlineNoticeTone, string> = {
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info-blue",
  neutral: "text-foreground",
};

const descriptionClasses: Record<InlineNoticeTone, string> = {
  success: "text-success",
  warning: "text-warning",
  danger: "text-danger",
  info: "text-info-blue",
  neutral: "text-foreground-muted",
};

const defaultIcons: Record<
  Exclude<InlineNoticeTone, "neutral">,
  "TickCircle" | "Warning2" | "Danger" | "Info"
> = {
  success: "TickCircle",
  warning: "Warning2",
  danger: "Danger",
  info: "Info",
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
  const noticeIcon =
    icon === undefined && tone !== "neutral" ? (
      <Icon name={defaultIcons[tone]} size={16} />
    ) : (
      icon
    );

  return (
    <div
      className={cn(
        "flex w-full flex-col gap-4 rounded-xl border px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between",
        toneClasses[tone],
        className,
      )}
      role={role ?? (tone === "danger" ? "alert" : undefined)}
      {...properties}
    >
      <div className="flex min-w-0 items-start gap-3">
        {noticeIcon ? (
          <span className={cn("mt-0.5 shrink-0", iconClasses[tone])}>
            {noticeIcon}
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
                title ? "mt-1 text-xs" : "text-sm",
                "[&_*]:!text-inherit",
                descriptionClasses[tone],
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
            noticeIcon ? "pl-7 sm:pl-0" : undefined,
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
