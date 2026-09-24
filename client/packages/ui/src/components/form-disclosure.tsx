"use client";

import { useId, type ReactNode } from "react";
import {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from "@eventorch/ui/components/collapsible";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { MainButton } from "@eventorch/ui/lib/button";
import { cn } from "@eventorch/ui/lib/utils";

interface FormDisclosureProperties {
  readonly title: string;
  readonly description: string;
  readonly children: ReactNode;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly errorCount?: number;
  readonly className?: string;
}

/** Keeps optional form fields available without giving them the same weight as required inputs. */
export function FormDisclosure({
  title,
  description,
  children,
  open,
  onOpenChange,
  errorCount = 0,
  className,
}: FormDisclosureProperties) {
  const descriptionId = useId();

  return (
    <Collapsible
      className={cn("rounded-lg bg-surface-subtle px-4", className)}
      onOpenChange={onOpenChange}
      open={open}
    >
      <div className="flex flex-col gap-0 py-3">
        <CollapsibleTrigger asChild>
          <MainButton
            aria-describedby={descriptionId}
            className="h-auto w-full justify-between gap-3 rounded-md px-0 py-0 text-left hover:bg-transparent"
            type="button"
            variant="ghost"
          >
            <span className="flex min-w-0 flex-col items-start gap-1">
              <span className="text-sm font-semibold text-foreground">
                {title}
              </span>
              {errorCount > 0 ? (
                <span className="inline-flex items-center gap-1 text-xs font-medium text-danger">
                  <Icon name="Danger" size={14} />
                  {errorCount}{" "}
                  {errorCount === 1 ? "field needs" : "fields need"} attention
                </span>
              ) : null}
            </span>
            <Icon
              className={cn(
                "transition-transform duration-150",
                open && "rotate-180",
              )}
              name="ArrowDown2"
              size={16}
            />
          </MainButton>
        </CollapsibleTrigger>
        <p className="text-sm text-foreground-muted" id={descriptionId}>
          {description}
        </p>
      </div>
      <CollapsibleContent className="pb-4 pt-2">{children}</CollapsibleContent>
    </Collapsible>
  );
}
