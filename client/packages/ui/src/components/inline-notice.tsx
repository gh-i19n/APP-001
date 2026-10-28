import * as React from "react";
import { ActionFailedIllustration } from "../illustrations/action-failed-illustration";
import { AttentionNeededIllustration } from "../illustrations/attention-needed-illustration";
import { DocumentsCompleteIllustration } from "../illustrations/documents-complete-illustration";
import { InformationIllustration } from "../illustrations/information-illustration";
import { NeutralNoticeIllustration } from "../illustrations/neutral-notice-illustration";
import { Icon } from "@eventorch/icons";
import { cn } from "../lib/utils";
import { ActionButton } from "./action-button";

type InlineNoticeTone = "success" | "warning" | "danger" | "info" | "neutral";

const toneClasses: Record<InlineNoticeTone, string> = {
  success: "border-success/40 bg-success-subtle",
  warning: "border-warning/40 bg-warning-subtle",
  danger: "border-danger/40 bg-danger-subtle",
  info: "border-info-blue/40 bg-info-blue-subtle",
  neutral: "border-border bg-surface-subtle",
};

const toneIllustrations: Record<InlineNoticeTone, React.ReactNode> = {
  success: <DocumentsCompleteIllustration />,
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

const InlineNoticeToneContext = React.createContext<InlineNoticeTone>("info");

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
  onDismiss,
  role,
  ...properties
}: Omit<React.ComponentProps<"div">, "title"> & {
  readonly tone?: InlineNoticeTone;
  readonly illustration?: React.ReactNode;
  readonly title?: React.ReactNode;
  readonly actions?: React.ReactNode;
  readonly onDismiss?: () => void;
}) {
  const noticeIllustration = illustration ?? toneIllustrations[tone];
  const resolvedActions = onDismiss ? (
    <>
      {actions}
      <ActionButton
        aria-label="Dismiss notice"
        icon={<Icon aria-hidden="true" name="X" size={16} />}
        isIconOnly
        onClick={onDismiss}
        size="icon"
        type="button"
        variant="ghost"
      />
    </>
  ) : (
    actions
  );

  return (
    <div
      data-slot="inline-notice"
      className={cn(
        "flex w-full flex-col gap-4 rounded-xl border px-5 py-4 text-sm sm:flex-row sm:items-center sm:justify-between",
        toneClasses[tone],
        className,
      )}
      role={role ?? (tone === "danger" ? "alert" : undefined)}
      {...properties}
    >
      <InlineNoticeToneContext.Provider value={tone}>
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
                className={cn(
                  "font-semibold tracking-tight",
                  titleClasses[tone],
                )}
              >
                {title}
              </div>
            ) : null}
            {children ? (
              title ? (
                <div
                  className={cn(
                    "mt-1 text-xs [&_*]:!text-inherit",
                    descriptionClasses[tone],
                  )}
                >
                  {children}
                </div>
              ) : (
                children
              )
            ) : null}
          </div>
        </div>
      </InlineNoticeToneContext.Provider>
      {resolvedActions ? (
        <div
          className={cn(
            "flex shrink-0 flex-wrap items-center gap-2 sm:justify-end",
            "pl-15 sm:pl-0",
          )}
        >
          {resolvedActions}
        </div>
      ) : null}
    </div>
  );
}

function InlineNoticeTitle({
  children,
  className,
  ...properties
}: React.ComponentProps<"div">) {
  const tone = React.useContext(InlineNoticeToneContext);
  return (
    <div
      className={cn(
        "font-semibold tracking-tight",
        titleClasses[tone],
        className,
      )}
      data-slot="inline-notice-title"
      {...properties}
    >
      {children}
    </div>
  );
}

function InlineNoticeDescription({
  children,
  className,
  ...properties
}: React.ComponentProps<"div">) {
  const tone = React.useContext(InlineNoticeToneContext);
  return (
    <div
      className={cn(
        "text-xs leading-relaxed",
        descriptionClasses[tone],
        className,
      )}
      data-slot="inline-notice-description"
      {...properties}
    >
      {children}
    </div>
  );
}

export {
  InlineNotice,
  InlineNoticeDescription,
  InlineNoticeTitle,
  type InlineNoticeTone,
};
