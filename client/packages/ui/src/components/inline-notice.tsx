import * as React from "react";
import { ActionFailedIllustration } from "../illustrations/action-failed-illustration";
import { AttentionNeededIllustration } from "../illustrations/attention-needed-illustration";
import { EmptyReviewQueueIllustration } from "../illustrations/empty-review-queue-illustration";
import { InformationIllustration } from "../illustrations/information-illustration";
import { NeutralNoticeIllustration } from "../illustrations/neutral-notice-illustration";
import { cn } from "../lib/utils";

type InlineNoticeTone = "success" | "warning" | "danger" | "info" | "neutral";

const toneClasses: Record<InlineNoticeTone, string> = {
  success: "border-success/40 bg-success-subtle",
  warning: "border-warning/40 bg-warning-subtle",
  danger: "border-danger/40 bg-danger-subtle",
  info: "border-info-blue/40 bg-info-blue-subtle",
  neutral: "border-border bg-surface-subtle",
};

const toneIllustrations: Record<InlineNoticeTone, React.ReactNode> = {
  success: <EmptyReviewQueueIllustration />,
  warning: <AttentionNeededIllustration />,
  danger: <ActionFailedIllustration />,
  info: <InformationIllustration />,
  neutral: <NeutralNoticeIllustration />,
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

/**
 * Persistent contextual guidance for a page, panel, or dialog. Use transient
 * toasts for the result of an action; use this component when the message or
 * recovery action must remain available until its underlying state changes.
 * Notices use a tone-matched illustration; provide `illustration` when the
 * message has a more specific state than its tone.
 */
function InlineNotice({
  className,
  tone = "info",
  illustration,
  title,
  children,
  actions,
  role,
  ...properties
}: Omit<React.ComponentProps<"div">, "title"> & {
  readonly tone?: InlineNoticeTone;
  readonly illustration?: React.ReactNode;
  readonly title?: React.ReactNode;
  readonly actions?: React.ReactNode;
}) {
  const noticeIllustration = illustration ?? toneIllustrations[tone];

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
      <div className="flex min-w-0 items-center gap-3">
        <span
          aria-hidden="true"
          className="size-12 shrink-0 [&_svg]:block [&_svg]:h-full [&_svg]:w-full"
        >
          {noticeIllustration}
        </span>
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
            "pl-15 sm:pl-0",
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
