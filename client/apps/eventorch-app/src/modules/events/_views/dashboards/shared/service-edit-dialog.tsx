"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { MainButton } from "@eventorch/ui/lib/button";
import { feedback } from "@/lib/tools/feedback";
import {
  useAddPlanningDependencyMutation,
  useUpdateServiceRequirementMutation,
} from "../../../hooks/use-corporate-plan";
import type { PlanningServiceNode } from "../../../types/corporate-planning";
import {
  ServiceEditForm,
  toServiceUpdateFields,
  type DependencyType,
  type Priority,
  type ServiceOption,
  type CapabilityOption,
} from "../../planning/service-edit-form";

interface ServiceEditDialogProperties {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly eventId: string | undefined;
  readonly planId: string | undefined;
  readonly service: PlanningServiceNode;
  readonly services: readonly ServiceOption[];
  readonly capabilities: readonly CapabilityOption[];
}

/**
 * Edit dialog for one service definition, used inside the single service
 * workspace surface. Wraps the shared ServiceEditForm with the update and
 * dependency mutations.
 */
export function ServiceEditDialog({
  open,
  onOpenChange,
  eventId,
  planId,
  service,
  services,
  capabilities,
}: ServiceEditDialogProperties) {
  const updateService = useUpdateServiceRequirementMutation(eventId, planId);
  const addDependency = useAddPlanningDependencyMutation(eventId, planId);
  const saving = updateService.isPending || addDependency.isPending;

  return (
    <AppDialog
      className="max-w-5xl!"
      open={open}
      onOpenChange={onOpenChange}
      title={`Edit ${service.label}`}
      footer={
        <div className="flex items-center justify-end gap-2">
          <MainButton
            isDisabled={saving}
            onClick={() => onOpenChange(false)}
            type="button"
            variant="outline"
          >
            Cancel
          </MainButton>
          <MainButton
            isDisabled={saving}
            form="service-edit-form"
            type="submit"
            variant="primary"
          >
            {saving ? "Saving…" : "Save definition"}
          </MainButton>
        </div>
      }
    >
      <ServiceEditForm
        formId="service-edit-form"
        hideActions
        onCancel={() => onOpenChange(false)}
        onSave={(values) => {
          if (!eventId) return;
          updateService.mutate(
            {
              serviceRequirementId: service.id,
              fields: {
                ...toServiceUpdateFields(values),
                expectedVersion: service.version,
              },
            },
            {
              onSuccess: () => {
                if (!values.newDependency) {
                  onOpenChange(false);
                  feedback.success(`${service.label} updated`);
                  return;
                }
                addDependency.mutate(
                  {
                    eventId,
                    data: {
                      upstreamServiceId: values.newDependency.upstreamServiceId,
                      downstreamServiceId: service.id,
                      dependencyType: values.newDependency
                        .dependencyType as DependencyType,
                      isBlocking: values.newDependency.criticality !== "MEDIUM",
                      lagDays: 0,
                      critical: values.newDependency.criticality === "CRITICAL",
                      reason: values.newDependency.reason,
                    },
                  },
                  {
                    onSuccess: () => {
                      onOpenChange(false);
                      feedback.success(`${service.label} updated`);
                    },
                    // The service saved but its new dependency did not — the
                    // planner needs to know the link is missing.
                    onError: (dependencyError) =>
                      feedback.error(
                        dependencyError,
                        "The service saved but its dependency could not be added.",
                      ),
                  },
                );
              },
              onError: (updateError) =>
                feedback.error(updateError, "Unable to save the service."),
            },
          );
        }}
        saving={saving}
        services={services}
        values={{
          serviceName: service.label,
          category: service.category,
          description: service.description ?? "",
          riskIfMissing: service.riskIfMissing ?? "",
          status: service.status,
          priority: service.priority as Priority,
          timing: service.timing,
          capabilityType: service.capabilityType,
          owner: service.owner,
          provider: service.provider,
          scope: service.scope,
          requirements: service.requirements,
          deliverables: service.deliverables,
          acceptanceCriteria: service.acceptanceCriteria,
          constraints: service.constraints,
          timingDetails: service.timingDetails,
          serviceDependencies: service.serviceDependencies,
          newDependency: null,
        }}
        capabilities={capabilities}
      />
    </AppDialog>
  );
}
