"use client";

import { type ReactNode } from "react";
import { cn } from "@eventorch/ui/lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "./dialog";

interface AppDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly title: string;
  readonly description?: string;
  readonly children: ReactNode;
  readonly footer?: ReactNode;
  readonly className?: string;
}

export function AppDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
}: AppDialogProps) {
  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent
        className={cn(
          "bg-paper border-rule p-0 gap-0 overflow-hidden flex flex-col max-h-screen",
          className,
        )}
      >
        <DialogHeader className="shrink-0 px-5 py-4 border-b border-rule bg-eo-card">
          <DialogTitle className="text-xs font-semibold text-ink leading-none">
            {title}
          </DialogTitle>
          <DialogDescription className="sr-only">
            {description ?? title}
          </DialogDescription>
        </DialogHeader>
        <div className="flex-1 overflow-y-auto min-h-0 px-5 py-4">
          {children}
        </div>
        {footer ? (
          <div className="shrink-0 px-5 py-4 bg-eo-card border-t border-rule">
            {footer}
          </div>
        ) : null}
      </DialogContent>
    </Dialog>
  );
}
