import type { ReactNode } from "react";
import { ActionFailedIllustration } from "../illustrations/action-failed-illustration";
import { AttentionNeededIllustration } from "../illustrations/attention-needed-illustration";
import { DocumentsCompleteIllustration } from "../illustrations/documents-complete-illustration";
import { EmptyReviewQueueIllustration } from "../illustrations/empty-review-queue-illustration";
import { EmptySearchIllustration } from "../illustrations/empty-search-illustration";
import { PageNotFoundIllustration } from "../illustrations/page-not-found-illustration";
import { cn } from "../lib/utils";
import { Alert, AlertDescription, AlertTitle } from "../primitives/alert";

type StateNoticeKind =
  | "empty"
  | "error"
  | "waiting"
  | "success"
  | "restricted"
  | "not-found";
const illustrations: Record<StateNoticeKind, ReactNode> = {
  empty: <EmptySearchIllustration />,
  error: <ActionFailedIllustration />,
  waiting: <EmptyReviewQueueIllustration />,
  success: <DocumentsCompleteIllustration />,
  restricted: <AttentionNeededIllustration />,
  "not-found": <PageNotFoundIllustration />,
};

/** Presents a whole page or panel state with its explanation and recovery action. */
export function StateNotice({
  kind,
  title,
  children,
  actions,
  illustration,
  className,
}: {
  readonly kind: StateNoticeKind;
  readonly title: string;
  readonly children?: ReactNode;
  readonly actions?: ReactNode;
  readonly illustration?: ReactNode;
  readonly className?: string;
}) {
  return (
    <Alert
      role={kind === "error" ? "alert" : "status"}
      className={cn(
        "flex min-h-48 flex-col items-center gap-4 border-0 bg-transparent p-6 text-center",
        className,
      )}
    >
      <div
        aria-hidden="true"
        className="w-24 shrink-0 [&_svg]:h-auto [&_svg]:w-full"
      >
        {illustration ?? illustrations[kind]}
      </div>
      <div className="flex max-w-lg flex-col gap-2">
        <AlertTitle className="m-0 text-base font-semibold">{title}</AlertTitle>
        {children ? (
          <AlertDescription className="text-sm leading-relaxed text-foreground-muted">
            {children}
          </AlertDescription>
        ) : null}
      </div>
      {actions ? (
        <div className="flex flex-wrap items-center justify-center gap-3">
          {actions}
        </div>
      ) : null}
    </Alert>
  );
}

export type { StateNoticeKind };
