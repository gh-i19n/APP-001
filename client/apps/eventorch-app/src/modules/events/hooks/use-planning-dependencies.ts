import { queryKeyRegistry } from '@/lib/react-query/query-keys';
import { createServiceHooks } from '@/lib/react-query/use-service-query';
import { dependencies } from '@/lib/tools/dependencies';
import type { DependenciesService } from '../services/dependencies.service';

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<DependenciesService>(dependencies.DEPENDENCIES_SERVICE);

const planningQueriesToRefresh = (eventId: string) => [
  queryKeyRegistry.planning.snapshot(eventId),
  queryKeyRegistry.planning.dependencies(eventId),
  queryKeyRegistry.events.plannerBlueprint(eventId),
];

export function useDependenciesByEvent(eventId: string) {
  return useServiceQuery(
    queryKeyRegistry.planning.dependencies(eventId),
    (service) => service.listByEvent(eventId),
    { staleTime: 30_000 },
  );
}

export function useCreateDependencyMutation() {
  return useServiceMutation(
    (
      service,
      payload: {
        eventId: string;
        data: Parameters<DependenciesService['create']>[1];
      },
    ) => service.create(payload.eventId, payload.data),
    { invalidateQueries: (_data, variables) => planningQueriesToRefresh(variables.eventId) },
  );
}

export function useDeleteDependencyMutation() {
  return useServiceMutation(
    (service, payload: { eventId: string; dependencyId: string }) =>
      service.delete(payload.eventId, payload.dependencyId),
    { invalidateQueries: (_data, variables) => planningQueriesToRefresh(variables.eventId) },
  );
}
