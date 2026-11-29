"use client";

import {
  useCancelDeliveryPackageMutation,
  useDeleteDeliveryPackageMutation,
} from "@/features/delivery-packages/hooks/use-planning";
import { feedback } from "@/infrastructure/services/feedback";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import {
  FormControl,
  FormControlLabel,
} from "@eventorch/ui/components/form-controls";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useState } from "react";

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
  const pending = cancelPackage.isPending || deletePackage.isPending;

  /**
   * Runs the governed command represented by the dialog's current mode. Both
   * outcomes report through the toast channel: the dialog closes on success so
   * an inline message would have nowhere to live, and on failure it stays open
   * with the toast explaining why.
   */
  function submit() {
    if (permanentDelete) {
      deletePackage.mutate(packageId, {
        onSuccess: () => {
          onOpenChange(false);
          feedback.success(`${packageName} deleted`);
          onRemoved("deleted");
        },
        onError: (requestError) =>
          feedback.error(
            requestError,
            "This package cannot be deleted. Cancel it instead.",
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
          feedback.success(`${packageName} cancelled`);
          onRemoved("cancelled");
        },
        onError: (requestError) =>
          feedback.error(
            requestError,
            "Unable to cancel the delivery package.",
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
          <ActionButton
            isDisabled={pending}
            onClick={() => onOpenChange(false)}
            type="button"
            variant="ghost"
          >
            Keep package
          </ActionButton>
          <ActionButton
            isDisabled={pending || (!permanentDelete && !reason.trim())}
            onClick={submit}
            type="button"
            variant="destructive"
          >
            {pending
              ? permanentDelete
                ? "Deleting…"
                : "Cancelling…"
              : permanentDelete
                ? "Delete package"
                : "Cancel package"}
          </ActionButton>
        </div>
      }
      open={open}
      title={
        permanentDelete ? `Delete ${packageName}?` : `Cancel ${packageName}?`
      }
      onOpenChange={onOpenChange}
    >
      <div className="space-y-4">
        <div className="flex items-start gap-3 rounded-lg border border-border bg-surface-subtle/40 p-3">
          <Icon
            className="mt-0.5 shrink-0 text-danger"
            name="Danger"
            size={16}
          />
          <p className="text-sm leading-relaxed text-foreground-muted">
            {permanentDelete
              ? "Only an unused draft can be deleted. This permanently removes the package and its owner assignment."
              : "Unused allocation and active estimates will be released. Commitments, invoices, payments, tasks, deliverables, dependencies, and audit activity remain available. Restoring the package will require a new allocation."}
          </p>
        </div>

        {!permanentDelete ? (
          <FormControl>
            <FormControlLabel htmlFor="cancel-delivery-package-reason">
              Why is this package no longer required?
            </FormControlLabel>
            <TextAreaInput
              id="cancel-delivery-package-reason"
              placeholder="For example: scope removed by the client or consolidated into another package."
              value={reason}
              onChange={(event) => setReason(event.target.value)}
            />
          </FormControl>
        ) : null}
      </div>
    </AppDialog>
  );
}
