import { cn } from "../lib/utils";
import * as React from "react";

/** Provides the shared flat, hairline-bordered surface for related content. */
function Card({ className, ...properties }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card"
      className={cn(
        "flex flex-col gap-5 rounded-lg border border-border bg-surface py-5 text-foreground",
        className,
      )}
      {...properties}
    />
  );
}

/** Aligns a card heading, description, and optional action. */
function CardHeader({ className, ...properties }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-header"
      className={cn(
        "@container/card-header grid auto-rows-min grid-rows-[auto_auto] items-start gap-1.5 px-5 has-data-[slot=card-action]:grid-cols-[1fr_auto] [.border-b]:pb-5",
        className,
      )}
      {...properties}
    />
  );
}

/** Renders the primary heading inside a card. */
function CardTitle({ className, ...properties }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-title"
      className={cn(
        "text-sm font-semibold leading-none tracking-tight",
        className,
      )}
      {...properties}
    />
  );
}

/** Renders supporting context beneath a card title. */
function CardDescription({
  className,
  ...properties
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-description"
      className={cn("text-foreground-muted text-sm", className)}
      {...properties}
    />
  );
}

/** Positions a secondary card action beside the header content. */
function CardAction({ className, ...properties }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-action"
      className={cn(
        "col-start-2 row-span-2 row-start-1 self-start justify-self-end",
        className,
      )}
      {...properties}
    />
  );
}

/** Provides the standard horizontal padding for card body content. */
function CardContent({
  className,
  ...properties
}: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-content"
      className={cn("px-5", className)}
      {...properties}
    />
  );
}

/** Aligns actions or summary information at the bottom of a card. */
function CardFooter({ className, ...properties }: React.ComponentProps<"div">) {
  return (
    <div
      data-slot="card-footer"
      className={cn("flex items-center px-5 [.border-t]:pt-5", className)}
      {...properties}
    />
  );
}

export {
  Card,
  CardHeader,
  CardFooter,
  CardTitle,
  CardAction,
  CardDescription,
  CardContent,
};
