"use client";

import { cn } from "@eventorch/ui/lib/utils";
import * as DialogPrimitive from "@radix-ui/react-dialog";
import { XIcon } from "lucide-react";
import * as React from "react";

function Dialog({
  modal = false,
  ...properties
}: React.ComponentProps<typeof DialogPrimitive.Root>) {
  return (
    <DialogPrimitive.Root data-slot="dialog" modal={modal} {...properties} />
  );
}

function DialogTrigger({
  ...properties
}: React.ComponentProps<typeof DialogPrimitive.Trigger>) {
  return <DialogPrimitive.Trigger data-slot="dialog-trigger" {...properties} />;
}

function DialogPortal({
  ...properties
}: React.ComponentProps<typeof DialogPrimitive.Portal>) {
  return <DialogPrimitive.Portal data-slot="dialog-portal" {...properties} />;
}

function DialogClose({
  ...properties
}: React.ComponentProps<typeof DialogPrimitive.Close>) {
  return <DialogPrimitive.Close data-slot="dialog-close" {...properties} />;
}

function DialogOverlay({
  className,
  ...properties
}: React.ComponentProps<"div">) {
  // Radix's own DialogPrimitive.Overlay renders null whenever the Dialog's
  // `modal` prop is falsy, and this project's Dialog defaults modal={false}
  // (see packages/ui/src/components/dialog.tsx Dialog). A plain div here
  // still mounts/unmounts correctly because DialogPortal wraps every direct
  // child in its own Presence keyed on the dialog's open state, independent
  // of `modal`. pointer-events-none keeps it purely visual so background
  // content stays interactive, matching the non-modal behavior.
  return (
    <div
      data-slot="dialog-overlay"
      data-state="open"
      className={cn(
        "animate-in fade-in-0 pointer-events-none fixed inset-0 z-50" +
          " bg-black/50 backdrop-blur-sm",
        className,
      )}
      {...properties}
    />
  );
}

interface DialogContentProperties extends React.ComponentProps<
  typeof DialogPrimitive.Content
> {
  hideClose?: boolean;
}

function DialogContent({
  className,
  children,
  hideClose = false,
  ...properties
}: DialogContentProperties) {
  return (
    <DialogPortal data-slot="dialog-portal">
      <DialogOverlay />
      <DialogPrimitive.Content
        data-slot="dialog-content"
        onPointerDownOutside={(event) => event.preventDefault()}
        onInteractOutside={(event) => event.preventDefault()}
        className={cn(
          "bg-background data-[state=open]:animate-in " +
            "data-[state=closed]:animate-out data-[state=closed]:fade-out-0" +
            " data-[state=open]:fade-in-0 data-[state=closed]:zoom-out-95 " +
            "data-[state=open]:zoom-in-95 fixed top-[50%] left-[50%] z-50 grid " +
            "w-full max-w-[calc(100%-2rem)] translate-x-[-50%] translate-y-[-50%] gap-4" +
            " rounded-lg border p-6 shadow-lg duration-200 sm:max-w-lg",
          className,
        )}
        {...properties}
      >
        {children}
        {!hideClose && (
          <DialogPrimitive.Close className="ring-offset-background focus:ring-ring data-[state=open]:bg-accent data-[state=open]:text-muted-foreground absolute top-4 right-4 rounded-xs opacity-70 transition-opacity hover:opacity-100 focus:ring-2 focus:ring-offset-2 focus:outline-hidden disabled:pointer-events-none [&_svg]:pointer-events-none [&_svg]:shrink-0 [&_svg:not([class*='size-'])]:size-4">
            <XIcon />
            <span className="sr-only">Close</span>
          </DialogPrimitive.Close>
        )}
      </DialogPrimitive.Content>
    </DialogPortal>
  );
}

function DialogHeader({
  className,
  ...properties
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-header"
      className={cn("flex flex-col gap-2 text-center sm:text-left", className)}
      {...properties}
    />
  );
}

function DialogFooter({
  className,
  ...properties
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="dialog-footer"
      className={cn(
        "flex flex-col-reverse gap-2 sm:flex-row sm:justify-end",
        className,
      )}
      {...properties}
    />
  );
}

function DialogTitle({
  className,
  ...properties
}: React.ComponentProps<typeof DialogPrimitive.Title>) {
  return (
    <DialogPrimitive.Title
      data-slot="dialog-title"
      className={cn("text-lg leading-none font-semibold", className)}
      {...properties}
    />
  );
}

function DialogDescription({
  className,
  ...properties
}: React.ComponentProps<typeof DialogPrimitive.Description>) {
  return (
    <DialogPrimitive.Description
      data-slot="dialog-description"
      className={cn("text-muted-foreground text-sm", className)}
      {...properties}
    />
  );
}

export {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogOverlay,
  DialogPortal,
  DialogTitle,
  DialogTrigger,
};
