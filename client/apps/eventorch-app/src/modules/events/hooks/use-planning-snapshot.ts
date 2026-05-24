import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { dependencies } from "@/lib/tools/dependencies";
import { useQueryClient } from "@tanstack/react-query";
import type { PlanningSnapshotService } from "../services/planning-snapshot.service";
import type { PlanningSnapshot } from "../types/planning-snapshot";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<PlanningSnapshotService>(
    dependencies.PLANNING_SNAPSHOT_SERVICE,
  );

const planningQueriesToRefresh = (eventId: string) => [
  queryKeyRegistry.planning.snapshot(eventId),
  queryKeyRegistry.planning.services(eventId),
  queryKeyRegistry.planning.dependencies(eventId),
  queryKeyRegistry.events.plannerBlueprint(eventId),
];

function writeSnapshotToCache(
  queryClient: ReturnType<typeof useQueryClient>,
  eventId: string,
  snapshot: PlanningSnapshot,
) {
  queryClient.setQueryData(queryKeyRegistry.planning.snapshot(eventId), snapshot);
}

export function usePlanningSnapshot(eventId: string) {
  return useServiceQuery(
    queryKeyRegistry.planning.snapshot(eventId),
    (service) => service.getSnapshot(eventId),
    { staleTime: 0 },
  );
}

export function useAddPlanningDependencyMutation() {
  const queryClient = useQueryClient();

  return useServiceMutation(
    (
      service,
      payload: {
        eventId: string;
        data: Parameters<PlanningSnapshotService["addDependency"]>[1];
      },
    ) => service.addDependency(payload.eventId, payload.data),
    {
      onSuccess: (snapshot, variables) => {
        writeSnapshotToCache(queryClient, variables.eventId, snapshot);
      },
      invalidateQueries: (_data, variables) =>
        planningQueriesToRefresh(variables.eventId),
    },
  );
}

export function useRemovePlanningDependencyMutation() {
  const queryClient = useQueryClient();

  return useServiceMutation(
    (service, payload: { eventId: string; dependencyId: string }) =>
      service.removeDependency(payload.eventId, payload.dependencyId),
    {
      onSuccess: (snapshot, variables) => {
        writeSnapshotToCache(queryClient, variables.eventId, snapshot);
      },
      invalidateQueries: (_data, variables) =>
        planningQueriesToRefresh(variables.eventId),
    },
  );
}

export function useChangePlanningServiceStatusMutation() {
  const queryClient = useQueryClient();

  return useServiceMutation(
    (
      service,
      payload: {
        eventId: string;
        serviceId: string;
        data: Parameters<PlanningSnapshotService["changeServiceStatus"]>[2];
      },
    ) =>
      service.changeServiceStatus(
        payload.eventId,
        payload.serviceId,
        payload.data,
      ),
    {
      onSuccess: (snapshot, variables) => {
        writeSnapshotToCache(queryClient, variables.eventId, snapshot);
      },
      invalidateQueries: (_data, variables) =>
        planningQueriesToRefresh(variables.eventId),
    },
  );
}

export function useLockPlanningSnapshotMutation() {
  const queryClient = useQueryClient();

  return useServiceMutation(
    (
      service,
      payload: { eventId: string; approval: boolean; acknowledgeBudgetOverride: boolean },
    ) =>
      service.lockPlan(payload.eventId, {
        approval: payload.approval,
        acknowledgeBudgetOverride: payload.acknowledgeBudgetOverride,
      }),
    {
      onSuccess: (snapshot, variables) => {
        writeSnapshotToCache(queryClient, variables.eventId, snapshot);
      },
      invalidateQueries: (_data, variables) =>
        planningQueriesToRefresh(variables.eventId),
    },
  );
}
