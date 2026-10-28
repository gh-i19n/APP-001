"use client";

import { type ComponentProps, type ReactNode } from "react";
import { cn } from "../lib/utils";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "../primitives/dialog";

interface AppDialogProps {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onCloseAutoFocus?: ComponentProps<
    typeof DialogContent
  >["onCloseAutoFocus"];
  readonly title: string;
  readonly description?: string;
  readonly children?: ReactNode;
  readonly footer?: ReactNode;
  /** Uses spacing alone when a dialog should not show header or footer dividers. */
  readonly showSeparators?: boolean;
  readonly className?: string;
  readonly dialogHeaderClassName?: string;
  readonly dialogTitleClassName?: string;
  readonly dialogFooterClassName?: string;
  /** Overrides the dialog body layout for bounded composite workspaces. */
  readonly bodyClassName?: string;
  readonly presentation?: "dialog" | "page";
  /** Keeps the modal behavior while showing only the caller's content surface. */
  readonly contentOnly?: boolean;
}

/** Renders shared content either as an overlay dialog or a full workspace page. */
export function AppDialog({
  open,
  onOpenChange,
  onCloseAutoFocus,
  title,
  description,
  children,
  footer,
  showSeparators = true,
  className,
  dialogHeaderClassName,
  dialogTitleClassName,
  dialogFooterClassName,
  bodyClassName,
  presentation = "dialog",
  contentOnly = false,
}: AppDialogProps) {
  if (presentation === "page") {
    return (
      <main
        className={cn("min-h-screen bg-surface text-foreground", className)}
      >
        {/*
          Page-mode title: this is the page's `h1`, so it uses the same display
          treatment every full lifecycle page uses (the events portfolio,
          Overview, Concept, Master Plan) — Geist, semibold weight,
          tight tracking/leading — rather than a quiet inline label.
          The header is constrained to the same max-w-7xl column as the body so
          the title sits directly above the content instead of hard against the
          viewport edge.
        */}
        <header
          className={cn(
            "border-b border-border bg-surface",
            !showSeparators && "border-b-0",
          )}
        >
          <div
            className={cn("mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-5")}
          >
            <h1
              className={cn(
                "m-0 text-2xl font-semibold leading-tight tracking-tight text-foreground",
              )}
            >
              {title}
            </h1>
          </div>
        </header>
        {children ? (
          <div
            className={cn("mx-auto w-full max-w-7xl px-4 py-6 sm:px-6 lg:px-5")}
          >
            {children}
          </div>
        ) : null}
        {footer && (
          <div
            className={cn(
              "border-t border-border bg-surface px-8 py-4",
              !showSeparators && "border-t-0",
            )}
          >
            {footer}
          </div>
        )}
      </main>
    );
  }

  return (
    <Dialog onOpenChange={onOpenChange} open={open}>
      <DialogContent
        hideClose={contentOnly}
        onCloseAutoFocus={onCloseAutoFocus}
        className={cn(
          "flex max-h-11/12 min-w-0 flex-col gap-0 overflow-hidden border-border bg-surface p-0",
          contentOnly &&
            "rounded-none border-transparent bg-transparent shadow-none",
          className,
        )}
      >
        <DialogHeader
          className={cn(
            "shrink-0 border-b border-border bg-surface p-5",
            contentOnly && "sr-only",
            !showSeparators && "border-b-0",
            dialogHeaderClassName,
          )}
        >
          <DialogTitle
            className={cn(
              "text-xl font-semibold leading-none text-foreground",
              dialogTitleClassName,
            )}
          >
            {title}
          </DialogTitle>
          <DialogDescription className={cn("sr-only")}>
            {description ?? title}
          </DialogDescription>
        </DialogHeader>
        {children ? (
          <div
            className={cn(
              "min-h-0 min-w-0 flex-1 overflow-x-hidden overflow-y-auto px-5 py-5",
              contentOnly && "px-0 py-0",
              bodyClassName,
            )}
          >
            {children}
          </div>
        ) : null}
        {footer && (
          <div
            className={cn(
              "shrink-0 border-t border-border bg-surface px-5 py-4",
              !showSeparators && "border-t-0",
              dialogFooterClassName,
            )}
          >
            {footer}
          </div>
        )}
      </DialogContent>
    </Dialog>
  );
}
