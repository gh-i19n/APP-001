import { conceptQueryKeys } from "@/features/concept/services/query-keys";
import { eventCatalogQueryKeys } from "@/features/event-catalog/services/query-keys";
import { eventWorkspaceQueryKeys } from "@/features/event-workspace/services/query-keys";
import { createServiceHooks } from "@/infrastructure/query/use-service-query";
import { dependencies } from "@/infrastructure/services/dependencies";
import { useQueryClient } from "@tanstack/react-query";
import type { EventWorkspacePlanningService } from "../services/planning-service";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<EventWorkspacePlanningService>(
    dependencies.PLANNING_EVENT_WORKSPACE,
  );

export function usePlanningDashboardSnapshotByPlan(planId?: string) {
  return useServiceQuery(
    eventWorkspaceQueryKeys.corporate.dashboardSnapshotByPlan(planId ?? "none"),
    (service) => service.getDashboardSnapshotByPlan(planId!),
    { staleTime: 15_000, enabled: !!planId },
  );
}

export function usePlanningDashboardSnapshotByEvent(eventId?: string) {
  return useServiceQuery(
    eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
      eventId ?? "none",
    ),
    (service) => service.getDashboardSnapshotByEvent(eventId!),
    { staleTime: 15_000, enabled: !!eventId, retry: false },
  );
}

export function usePreviewEventImpactMutation(eventId?: string) {
  return useServiceMutation(
    (service, vars: { changedFields: Record<string, unknown> }) =>
      service.previewEventImpact(eventId!, vars.changedFields),
  );
}

export function useApplyEventChangesMutation(eventId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (
      service,
      vars: { changedFields: Record<string, unknown>; previewId?: string },
    ) =>
      service.applyEventChanges(eventId!, vars.changedFields, vars.previewId),
    {
      onSuccess: () => {
        void queryClient.invalidateQueries({
          queryKey: eventCatalogQueryKeys.events.all,
        });
        void queryClient.invalidateQueries({
          queryKey: conceptQueryKeys.corporate.all,
        });
        if (eventId) {
          void queryClient.invalidateQueries({
            queryKey:
              eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              ),
          });
          void queryClient.invalidateQueries({
            queryKey: conceptQueryKeys.corporate.planningIssues(eventId),
          });
        }
      },
    },
  );
}

export function useRevertEventChangesMutation(eventId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, vars: { batchId: string }) =>
      service.revertEventChanges(eventId!, vars.batchId),
    {
      onSuccess: () => {
        if (eventId) {
          void queryClient.invalidateQueries({
            queryKey:
              eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              ),
          });
        }
      },
    },
  );
}
