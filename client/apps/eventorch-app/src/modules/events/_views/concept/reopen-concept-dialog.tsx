"use client";

import { Field, FieldLabel } from "@eventorch/ui/components/field";
import { useState } from "react";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { Textarea } from "@eventorch/ui/components/textarea";
import { useConceptReopenImpact } from "../../hooks/use-planner-event";

interface ReopenConceptDialogProperties {
  readonly eventId: string;
  readonly open: boolean;
  readonly reopening: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onConfirm: (reason: string) => void;
}

const currencyFormatter = new Intl.NumberFormat(undefined, {
  style: "currency",
  currency: "USD",
});

/**
 * Confirms a concept reopen with the impact it may unsettle in Coordination
 * and requires a stated reason — the concept's change-control record, not
 * just a silent unlock.
 */
export function ReopenConceptDialog({
  eventId,
  open,
  reopening,
  onOpenChange,
  onConfirm,
}: ReopenConceptDialogProperties) {
  const [reason, setReason] = useState("");
  const impactQuery = useConceptReopenImpact(open ? eventId : undefined);
  const impact = impactQuery.data;
  const hasCoordinationImpact =
    impact != null &&
    (impact.servicesInSourcingOrLater > 0 || impact.committedTotal > 0);

  return (
    <AppDialog
      onOpenChange={(next) => {
        if (!next) setReason("");
        onOpenChange(next);
      }}
      open={open}
      title="Reopen the concept for amendment"
      footer={
        <div className={cn("flex justify-end gap-2")}>
          <MainButton onClick={() => onOpenChange(false)} variant="ghost">
            Cancel
          </MainButton>
          <MainButton
            isDisabled={reopening || !reason.trim()}
            isLoading={reopening}
            onClick={() => onConfirm(reason.trim())}
          >
            Reopen for amendment
          </MainButton>
        </div>
      }
    >
      <div className={cn("space-y-3 py-1")}>
        <p className={cn("m-0 text-sm text-foreground-muted")}>
          This lets the planning team add an updated source brief and review
          the resulting changes. The client must approve the revised concept
          before Concept can complete again.
        </p>

        {impactQuery.isLoading ? (
          <p className={cn("m-0 text-xs text-foreground-muted")}>
            Checking Coordination impact…
          </p>
        ) : hasCoordinationImpact && impact ? (
          <div
            className={cn(
              "flex items-start gap-2 rounded-md border border-border bg-surface px-3 py-2",
            )}
          >
            <Icon
              className={cn("mt-0.5 shrink-0 text-warning")}
              name="Danger"
              size={15}
            />
            <p className={cn("m-0 text-xs text-foreground-muted")}>
              Coordination has already moved on this event —{" "}
              {impact.servicesInSourcingOrLater} service
              {impact.servicesInSourcingOrLater === 1 ? "" : "s"} in sourcing or
              later ({impact.servicesCommittedOrBeyond} committed or beyond),
              with {currencyFormatter.format(impact.committedTotal)} already
              committed. Reopening won&rsquo;t undo that work — review it
              manually.
            </p>
          </div>
        ) : null}

        <Field className="pt-3">
          <FieldLabel
            className={cn("text-xs font-medium text-foreground-muted")}
            htmlFor="reopen-reason"
          >
            Reason for reopening
          </FieldLabel>
          <Textarea
            className={cn(
              "min-h-24 resize-none border-border bg-surface text-foreground placeholder:text-foreground-muted",
            )}
            id="reopen-reason"
            onChange={(event) => setReason(event.target.value)}
            placeholder="What changed, and why does the concept need to be amended?"
            value={reason}
          />
        </Field>
      </div>
    </AppDialog>
  );
}
