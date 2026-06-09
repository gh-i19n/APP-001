import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { dependencies } from "@/lib/tools/dependencies";
import {
  EventsService,
  type EventListParameters,
} from "../services/events.service";
import type {
  ActivatePhasePayload,
  ChangeEventStatusPayload,
  CreateEventPayload,
  UpdateEventPayload,
} from "../types/orchestration";

const { useServiceMutation, useServiceQuery } =
  createServiceHooks<EventsService>(dependencies.EVENTS_SERVICE);

const eventQueriesToRefresh = () => [
  queryKeyRegistry.events.all,
  queryKeyRegistry.events.plannerBlueprint(),
  queryKeyRegistry.corporate.all,
];

export function usePlannerEventBlueprint(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.events.plannerBlueprint(eventId),
    (service) => service.getPlannerBlueprint(eventId),
    {
      placeholderData: undefined,
      staleTime: 30_000,
    },
  );
}

export function useEventList(parameters: EventListParameters = {}) {
  return useServiceQuery(
    queryKeyRegistry.events.list(
      parameters as unknown as Record<string, string>,
    ),
    (service) => service.listEvents(parameters),
    {
      staleTime: 30_000,
    },
  );
}

export function useCreateEventMutation() {
  return useServiceMutation(
    (service, payload: CreateEventPayload) => service.createEvent(payload),
    {
      invalidateQueries: eventQueriesToRefresh,
    },
  );
}

export function useUpdateEventMutation() {
  return useServiceMutation(
    (service, payload: UpdateEventPayload) => service.updateEvent(payload),
    {
      invalidateQueries: eventQueriesToRefresh,
    },
  );
}

export function useDeleteEventMutation() {
  return useServiceMutation(
    (service, eventId: string) => service.deleteEvent(eventId),
    {
      invalidateQueries: eventQueriesToRefresh,
    },
  );
}

export function useChangeEventStatusMutation() {
  return useServiceMutation(
    (service, payload: ChangeEventStatusPayload) =>
      service.changeEventStatus(payload),
    {
      invalidateQueries: eventQueriesToRefresh,
    },
  );
}

export function useOrganizationMembers() {
  return useServiceQuery(
    queryKeyRegistry.organizations.users("current"),
    (service) => service.getOrganizationMembers(),
    { staleTime: 60_000 },
  );
}

export function useActivatePhaseMutation() {
  return useServiceMutation(
    (service, payload: ActivatePhasePayload) => service.activatePhase(payload),
    { invalidateQueries: eventQueriesToRefresh },
  );
}

export function useCompletePhaseMutation() {
  return useServiceMutation(
    (service, payload: ActivatePhasePayload) => service.completePhase(payload),
    { invalidateQueries: eventQueriesToRefresh },
  );
}

export function useAddOrganizationMemberMutation() {
  return useServiceMutation(
    (
      service,
      payload: {
        firstName: string;
        lastName: string;
        email: string;
        role: string;
      },
    ) => service.addOrganizationMember(payload),
    {
      invalidateQueries: () => [
        queryKeyRegistry.organizations.users("current"),
      ],
    },
  );
}
