"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Button } from "@eventorch/ui/components/button";
import { Label } from "@eventorch/ui/components/label";
import { Textarea } from "@eventorch/ui/components/textarea";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useState } from "react";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import {
  useCancelDeliveryPackageMutation,
  useDeleteDeliveryPackageMutation,
} from "../../hooks/use-corporate-plan";

interface RemoveDeliveryPackageDialogProps {
  readonly eventId: string;
  readonly packageId: string;
  readonly packageName: string;
  readonly permanentDelete: boolean;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly onRemoved: (action: "deleted" | "cancelled") => void;
}

/**
 * Gives governance roles one safe removal decision: delete an empty draft or
 * cancel package work while preserving its event and commercial history.
 */
export function RemoveDeliveryPackageDialog({
  eventId,
  packageId,
  packageName,
  permanentDelete,
  open,
  onOpenChange,
  onRemoved,
}: RemoveDeliveryPackageDialogProps) {
  const cancelPackage = useCancelDeliveryPackageMutation(eventId);
  const deletePackage = useDeleteDeliveryPackageMutation(eventId);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const pending = cancelPackage.isPending || deletePackage.isPending;

  /** Runs the governed command represented by the dialog's current mode. */
  function submit() {
    setError(null);
    if (permanentDelete) {
      deletePackage.mutate(packageId, {
        onSuccess: () => {
          onOpenChange(false);
          onRemoved("deleted");
        },
        onError: (requestError) =>
          setError(
            getApiErrorMessage(
              requestError,
              "This package cannot be deleted. Cancel it instead.",
            ),
          ),
      });
      return;
    }
    cancelPackage.mutate(
      { packageId, reason },
      {
        onSuccess: () => {
          setReason("");
          onOpenChange(false);
          onRemoved("cancelled");
        },
        onError: (requestError) =>
          setError(
            getApiErrorMessage(
              requestError,
              "Unable to cancel the delivery package.",
            ),
          ),
      },
    );
  }

  return (
    <AppDialog
      className="sm:max-w-lg"
      description={
        permanentDelete
          ? `Permanently delete the unused ${packageName} draft.`
          : `Cancel ${packageName}, release its planned budget, and preserve its financial history.`
      }
      footer={
        <div className="flex justify-end gap-2">
          <Button
            disabled={pending}
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Keep package
          </Button>
          <Button
            disabled={pending || (!permanentDelete && !reason.trim())}
            variant="destructive"
            onClick={submit}
          >
            {pending
              ? permanentDelete
                ? "Deleting…"
                : "Cancelling…"
              : permanentDelete
                ? "Delete package"
                : "Cancel package"}
          </Button>
        </div>
      }
      open={open}
      title={
        permanentDelete
          ? `Delete ${packageName}?`
          : `Cancel ${packageName}?`
      }
      onOpenChange={onOpenChange}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-rule-2 bg-paper-2/40 p-3">
          <Icon
            className="mt-0.5 shrink-0 text-danger"
            name="AlertTriangle"
            size={16}
          />
          <p className="text-sm leading-relaxed text-ink-3">
            {permanentDelete
              ? "Only an unused draft can be deleted. This permanently removes the package and its owner assignment."
              : "Unused allocation and active estimates will be released. Commitments, invoices, payments, tasks, deliverables, dependencies, and audit activity remain available. Restoring the package will require a new allocation."}
          </p>
        </div>

        {!permanentDelete ? (
          <div className="space-y-2">
            <Label htmlFor="cancel-delivery-package-reason">
              Why is this package no longer required?
            </Label>
            <Textarea
              id="cancel-delivery-package-reason"
              placeholder="For example: scope removed by the client or consolidated into another package."
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </div>
        ) : null}

        {error ? <p className="text-sm text-danger">{error}</p> : null}
      </div>
    </AppDialog>
  );
}
