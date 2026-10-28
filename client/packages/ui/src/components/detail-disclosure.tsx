"use client";

import { Icon } from "@eventorch/icons";
import { useState, type ReactNode } from "react";
import { cn } from "../lib/utils";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "../primitives/collapsible";
import { ActionButton } from "./action-button";

interface DetailDisclosureProperties {
  readonly label: string;
  readonly accessibleLabel?: string;
  readonly summary?: ReactNode;
  readonly children: ReactNode;
  readonly defaultOpen?: boolean;
  readonly className?: string;
}

/** Keeps supporting record details available beside an always-visible summary. */
export function DetailDisclosure({
  label,
  accessibleLabel,
  summary,
  children,
  defaultOpen = false,
  className,
}: DetailDisclosureProperties) {
  const [open, setOpen] = useState(defaultOpen);

  return (
    <Collapsible
      className={cn("@container/disclosure min-w-0", className)}
      onOpenChange={setOpen}
      open={open}
    >
      <div
        className={cn(
          "flex min-w-0 flex-col items-start gap-2 @lg/disclosure:flex-row @lg/disclosure:items-center @lg/disclosure:gap-5",
        )}
      >
        {summary ? (
          <div className={cn("w-full min-w-0 @lg/disclosure:flex-1")}>
            {summary}
          </div>
        ) : null}
        <CollapsibleTrigger asChild>
          <ActionButton
            aria-label={accessibleLabel}
            className={cn(
              "min-h-11 shrink-0 gap-2 text-xs text-foreground-muted hover:text-foreground @lg/disclosure:min-h-8",
            )}
            size="sm"
            type="button"
            variant="ghost"
          >
            {label}
            <Icon
              aria-hidden="true"
              className={cn(open && "rotate-180")}
              name="ArrowDown2"
              size={14}
            />
          </ActionButton>
        </CollapsibleTrigger>
      </div>
      <CollapsibleContent className={cn("pt-4")}>{children}</CollapsibleContent>
    </Collapsible>
  );
}
