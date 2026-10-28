"use client";

import type { ReactNode } from "react";
import { cn } from "../lib/utils";
import { AppDialog } from "./app-dialog";
import { SuccessFeedback } from "./success-feedback";

interface SuccessModalProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly description: string;
  readonly illustration?: ReactNode;
  readonly children?: ReactNode;
  readonly actions?: ReactNode;
  readonly className?: string;
}

/** Shared success confirmation modal for completed Eventorch workflows. */
export function SuccessModal({
  open,
  onOpenChange,
  title,
  description,
  illustration,
  children,
  actions,
  className,
}: SuccessModalProps) {
  return (
    <AppDialog
      bodyClassName="flex flex-col items-center gap-6 px-6 py-16 text-center"
      className={cn("sm:max-w-lg", className)}
      description={description}
      dialogHeaderClassName="sr-only p-0"
      dialogTitleClassName="sr-only"
      onOpenChange={onOpenChange}
      open={open}
      title={title}
      showSeparators={false}
    >
      <SuccessFeedback
        title={title}
        description={description}
        illustration={illustration}
      >
        {children}
      </SuccessFeedback>
      {actions ? (
        <div className="flex w-full flex-wrap items-center justify-center gap-2">
          {actions}
        </div>
      ) : null}
    </AppDialog>
  );
}
