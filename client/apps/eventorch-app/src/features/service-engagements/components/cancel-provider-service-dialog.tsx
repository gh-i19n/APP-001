"use client";

import { useCancelPackageEngagementMutation } from "@/features/service-engagements/hooks/use-planning";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { FormControl, FormControlLabel } from "@eventorch/ui/components/form-controls";
import { TextAreaInput } from "@eventorch/ui/components/form-controls";
import { useState } from "react";

interface CancelProviderServiceDialogProps {
  readonly eventId: string;
  readonly packageId: string;
  readonly engagementId: string;
  readonly serviceName: string;
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
}

/** Records why a provider need was cancelled instead of deleting its history. */
export function CancelProviderServiceDialog({
  eventId,
  packageId,
  engagementId,
  serviceName,
  open,
  onOpenChange,
}: CancelProviderServiceDialogProps) {
  const cancelService = useCancelPackageEngagementMutation(eventId);
  const [reason, setReason] = useState("");

  /** Cancels the service and clears the local reason after a successful save. */
  function submit() {
    cancelService.mutate(
      { packageId, engagementId, reason },
      {
        onSuccess: () => {
          setReason("");
          onOpenChange(false);
        },
      },
    );
  }

  return (
    <AppDialog
      className="sm:max-w-lg"
      description={`Record why ${serviceName} is no longer required.`}
      footer={
        <div className="flex justify-end gap-2">
          <ActionButton
            type="button"
            variant="ghost"
            onClick={() => onOpenChange(false)}
          >
            Keep service
          </ActionButton>
          <ActionButton
            type="button"
            isDisabled={cancelService.isPending || !reason.trim()}
            isLoading={cancelService.isPending}
            variant="destructive"
            onClick={submit}
          >
            {cancelService.isPending ? "Cancelling…" : "Cancel service"}
          </ActionButton>
        </div>
      }
      open={open}
      title={`Cancel ${serviceName}?`}
      onOpenChange={onOpenChange}
    >
      <FormControl>
        <FormControlLabel htmlFor="cancel-provider-service-reason">
          Why is this service no longer required?
        </FormControlLabel>
        <TextAreaInput
          id="cancel-provider-service-reason"
          placeholder="For example: moved to another package or no longer within the approved scope."
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </FormControl>
    </AppDialog>
  );
}
