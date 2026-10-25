"use client";

import { Icon } from "@eventorch/icons";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";
import { AppDialog } from "./app-dialog";

interface SuccessModalProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly description: string;
  readonly children?: ReactNode;
  readonly footer?: ReactNode;
  readonly className?: string;
}

/** Shared success confirmation modal for completed Eventorch workflows. */
export function SuccessModal({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: SuccessModalProps) {
  return (
    <AppDialog
      bodyClassName="flex flex-col items-center gap-5 px-6 py-7 text-center"
      className={cn("sm:max-w-lg", className)}
      description={description}
      footer={footer}
      onOpenChange={onOpenChange}
      open={open}
      title={title}
    >
      <div className="flex size-16 items-center justify-center rounded-full bg-success/10 text-success">
        <Icon aria-hidden="true" name="TickCircle" size={40} />
      </div>
      <p className="m-0 max-w-sm text-sm text-foreground-muted">
        {description}
      </p>
      {children}
    </AppDialog>
  );
}
