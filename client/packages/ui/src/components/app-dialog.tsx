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
  readonly presentation?: "dialog" | "page";
}

/** Renders shared content either as an overlay dialog or a full workspace page. */
export function AppDialog({
  open,
  onOpenChange,
  title,
  description,
  children,
  footer,
  className,
  presentation = "dialog",
}: AppDialogProps) {
  if (presentation === "page") {
    return (
      <main className={cn("min-h-screen bg-paper text-ink", className)}>
        <header className="border-b border-rule bg-eo-card px-5 py-4">
          <h1 className="text-sm font-semibold text-ink">{title}</h1>
        </header>
        <div className="mx-auto w-full max-w-6xl px-5 py-6">{children}</div>
        {footer ? (
          <div className="border-t border-rule bg-eo-card px-5 py-4">
            {footer}
          </div>
        ) : null}
      </main>
    );
  }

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
