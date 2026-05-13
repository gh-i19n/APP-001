import { queryKeyRegistry } from '@/lib/http/query-keys';
import { createServiceHooks } from '@/lib/react-query/use-service-query';
import { dependencies } from '@/lib/tools/dependencies';
import { eventBlueprint } from '../_views/orchestration-dashboard/data';
import { EventsService } from '../services/events.service';
import type {
  ChangeEventStatusPayload,
  CreateEventPayload,
  UpdateEventPayload,
} from '../types/orchestration';

const { useServiceMutation, useServiceQuery } =
  createServiceHooks<EventsService>(dependencies.EVENTS_SERVICE);

const eventQueriesToRefresh = () => [
  queryKeyRegistry.events.all,
  queryKeyRegistry.events.plannerBlueprint(),
];

export function usePlannerEventBlueprint() {
  return useServiceQuery(
    queryKeyRegistry.events.plannerBlueprint(),
    (service) => service.getPlannerBlueprint(),
    {
      placeholderData: eventBlueprint,
      staleTime: 30_000,
    }
  );
}

export function useCreateEventMutation() {
  return useServiceMutation(
    (service, payload: CreateEventPayload) => service.createEvent(payload),
    {
      invalidateQueries: eventQueriesToRefresh,
    }
  );
}

export function useUpdateEventMutation() {
  return useServiceMutation(
    (service, payload: UpdateEventPayload) => service.updateEvent(payload),
    {
      invalidateQueries: eventQueriesToRefresh,
    }
  );
}

export function useDeleteEventMutation() {
  return useServiceMutation(
    (service, eventId: string) => service.deleteEvent(eventId),
    {
      invalidateQueries: eventQueriesToRefresh,
    }
  );
}

export function useChangeEventStatusMutation() {
  return useServiceMutation(
    (service, payload: ChangeEventStatusPayload) =>
      service.changeEventStatus(payload),
    {
      invalidateQueries: eventQueriesToRefresh,
    }
  );
}
