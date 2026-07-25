"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { useCreateServiceRequirementMutation } from "../../../hooks/use-corporate-plan";
import { AddServiceForm } from "../../planning/add-service-form";
import type { WorkstreamOption } from "../../planning/service-edit-form";

interface CreateServiceModalProperties {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly planId?: string;
  readonly eventId?: string;
  readonly defaultWorkstreamId?: string | null;
  readonly workstreams: readonly WorkstreamOption[];
}

/** Creates a custom external service beneath an existing Master Plan lane. */
export function CreateServiceModal({
  open,
  onOpenChange,
  planId,
  eventId,
  defaultWorkstreamId,
  workstreams,
}: CreateServiceModalProperties) {
  const createService = useCreateServiceRequirementMutation(planId, eventId);

  return (
    <AppDialog
      className="max-w-md"
      onOpenChange={onOpenChange}
      open={open}
      title="Create a service"
    >
      <AddServiceForm
        workstreams={workstreams}
        defaultWorkstreamId={defaultWorkstreamId ?? null}
        saving={createService.isPending}
        onCancel={() => onOpenChange(false)}
        onSubmit={(values) =>
          createService.mutate(
            {
              serviceName: values.serviceName,
              workstreamId: values.workstreamId,
              priority: values.priority,
              category: values.category,
              timing: values.timing,
              description: values.description,
              ownerRole: values.ownerRole,
            },
            { onSuccess: () => onOpenChange(false) },
          )
        }
      />
    </AppDialog>
  );
}
