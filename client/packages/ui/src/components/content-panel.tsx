import type * as React from "react";
import type { ReactNode } from "react";
import { cn } from "../lib/utils";
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../primitives/card";

interface ContentPanelProperties {
  readonly children: ReactNode;
  readonly className?: string;
  readonly labelledBy?: string;
}

/** Shared bordered surface for one related piece of workspace content. */
export function ContentPanel({
  children,
  className,
  labelledBy,
}: ContentPanelProperties) {
  return (
    <Card
      aria-labelledby={labelledBy}
      className={cn(
        "overflow-hidden border-border bg-surface gap-0 p-0",
        className,
      )}
    >
      {children}
    </Card>
  );
}

/** Standard heading region for ContentPanel. */
export function ContentPanelHeader({
  className,
  ...properties
}: React.ComponentProps<typeof CardHeader>) {
  return (
    <CardHeader className={cn("gap-1 p-5 sm:p-6", className)} {...properties} />
  );
}

/** Heading that stays aligned with the panel's shared typography. */
export function ContentPanelTitle({
  className,
  ...properties
}: React.ComponentProps<typeof CardTitle>) {
  return (
    <CardTitle
      className={cn("text-base font-semibold", className)}
      {...properties}
    />
  );
}

/** Supporting line under a ContentPanel title. */
export function ContentPanelDescription({
  className,
  ...properties
}: React.ComponentProps<typeof CardDescription>) {
  return (
    <CardDescription
      className={cn("text-sm text-foreground-muted", className)}
      {...properties}
    />
  );
}

/** Standard content region with responsive panel padding. */
export function ContentPanelBody({
  className,
  ...properties
}: React.ComponentProps<typeof CardContent>) {
  return (
    <CardContent className={cn("p-5 sm:p-6", className)} {...properties} />
  );
}

/** Optional panel action aligned with its heading. */
export function ContentPanelAction({
  className,
  ...properties
}: React.ComponentProps<typeof CardAction>) {
  return <CardAction className={cn("shrink-0", className)} {...properties} />;
}

/** Footer region separated from the panel content with the shared border. */
export function ContentPanelFooter({
  className,
  ...properties
}: React.ComponentProps<typeof CardFooter>) {
  return (
    <CardFooter
      className={cn("border-t border-border p-5 sm:p-6", className)}
      {...properties}
    />
  );
}
