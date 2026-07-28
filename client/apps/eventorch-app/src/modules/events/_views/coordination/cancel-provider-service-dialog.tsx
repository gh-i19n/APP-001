"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { Button } from "@eventorch/ui/components/button";
import { Label } from "@eventorch/ui/components/label";
import { Textarea } from "@eventorch/ui/components/textarea";
import { useState } from "react";
import { useCancelPackageEngagementMutation } from "../../hooks/use-corporate-plan";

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
          <Button variant="ghost" onClick={() => onOpenChange(false)}>
            Keep service
          </Button>
          <Button
            disabled={cancelService.isPending || !reason.trim()}
            variant="destructive"
            onClick={submit}
          >
            {cancelService.isPending ? "Cancelling…" : "Cancel service"}
          </Button>
        </div>
      }
      open={open}
      title={`Cancel ${serviceName}?`}
      onOpenChange={onOpenChange}
    >
      <div className="space-y-2">
        <Label htmlFor="cancel-provider-service-reason">
          Why is this service no longer required?
        </Label>
        <Textarea
          id="cancel-provider-service-reason"
          placeholder="For example: moved to another package or no longer within the approved scope."
          value={reason}
          onChange={(event) => setReason(event.target.value)}
        />
      </div>
    </AppDialog>
  );
}
