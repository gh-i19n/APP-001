import { queryKeyRegistry } from '@/lib/react-query/query-keys';
import { createServiceHooks } from '@/lib/react-query/use-service-query';
import { dependencies } from '@/lib/tools/dependencies';
import type { ServicesService } from '../services/services.service';

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<ServicesService>(dependencies.SERVICES_SERVICE);

const planningQueriesToRefresh = (eventId: string) => [
  queryKeyRegistry.planning.snapshot(eventId),
  queryKeyRegistry.planning.services(eventId),
  queryKeyRegistry.planning.dependencies(eventId),
  queryKeyRegistry.events.plannerBlueprint(eventId),
];

export function useServicesByEvent(eventId: string) {
  return useServiceQuery(
    queryKeyRegistry.planning.services(eventId),
    (service) => service.listByEvent(eventId),
    { staleTime: 30_000 },
  );
}

export function useServiceDetail(eventId: string, serviceId: string) {
  return useServiceQuery(
    queryKeyRegistry.planning.serviceDetail(eventId, serviceId),
    (service) => service.getById(eventId, serviceId),
    { staleTime: 30_000 },
  );
}

export function useCreateServiceMutation() {
  return useServiceMutation(
    (service, payload: { eventId: string; data: Parameters<ServicesService['create']>[1] }) =>
      service.create(payload.eventId, payload.data),
    { invalidateQueries: (_data, variables) => planningQueriesToRefresh(variables.eventId) },
  );
}

export function useUpdateServiceMutation() {
  return useServiceMutation(
    (
      service,
      payload: {
        eventId: string;
        serviceId: string;
        data: Parameters<ServicesService['update']>[2];
      },
    ) => service.update(payload.eventId, payload.serviceId, payload.data),
    { invalidateQueries: (_data, variables) => planningQueriesToRefresh(variables.eventId) },
  );
}

export function useDeleteServiceMutation() {
  return useServiceMutation(
    (service, payload: { eventId: string; serviceId: string }) =>
      service.delete(payload.eventId, payload.serviceId),
    { invalidateQueries: (_data, variables) => planningQueriesToRefresh(variables.eventId) },
  );
}

export function useChangeServiceStatusMutation() {
  return useServiceMutation(
    (
      service,
      payload: {
        eventId: string;
        serviceId: string;
        data: Parameters<ServicesService['changeStatus']>[2];
      },
    ) => service.changeStatus(payload.eventId, payload.serviceId, payload.data),
    { invalidateQueries: (_data, variables) => planningQueriesToRefresh(variables.eventId) },
  );
}
