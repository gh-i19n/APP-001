"use client";

import { useState } from "react";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { MainButton } from "@eventorch/ui/lib/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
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
        <div className="flex justify-end gap-2">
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
      <div className="space-y-3 py-1">
        <p className="m-0 text-sm text-ink-3">
          This unlocks the Understanding of the Brief for editing and requires
          the client to re-approve the concept before Concept can complete
          again.
        </p>

        {impactQuery.isLoading ? (
          <p className="m-0 text-xs text-ink-5">Checking Coordination impact…</p>
        ) : hasCoordinationImpact && impact ? (
          <div className="flex items-start gap-2 rounded-md border border-rule bg-paper px-3 py-2">
            <Icon className="mt-0.5 shrink-0 text-warning" name="AlertTriangle" size={15} />
            <p className="m-0 text-xs text-ink-4">
              Coordination has already moved on this event —{" "}
              {impact.servicesInSourcingOrLater} service
              {impact.servicesInSourcingOrLater === 1 ? "" : "s"} in sourcing
              or later ({impact.servicesCommittedOrBeyond} committed or
              beyond), with{" "}
              {currencyFormatter.format(impact.committedTotal)} already
              committed. Reopening won&rsquo;t undo that work — review it
              manually.
            </p>
          </div>
        ) : null}

        <div className="space-y-1.5">
          <label className="text-xs font-medium text-ink-4" htmlFor="reopen-reason">
            Reason for reopening
          </label>
          <Textarea
            className="min-h-24 resize-none border-rule bg-eo-card text-ink placeholder:text-ink-5"
            id="reopen-reason"
            onChange={(event) => setReason(event.target.value)}
            placeholder="What changed, and why does the concept need to be amended?"
            value={reason}
          />
        </div>
      </div>
    </AppDialog>
  );
}
