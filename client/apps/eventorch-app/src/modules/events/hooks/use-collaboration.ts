"use client";

import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { dependencies } from "@/lib/tools/dependencies";
import type { CollaborationService } from "../services/collaboration.service";
import type {
  CreateWorkItemPayload,
  UpdateWorkItemPayload,
} from "../types/collaboration";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<CollaborationService>(dependencies.COLLABORATION_SERVICE);

export function useMyWork(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.collaboration.myWork(eventId ?? ""),
    (service) => service.getMyWork(eventId!),
    { enabled: Boolean(eventId) },
  );
}

/** Org-wide counterpart to useMyWork — no eventId dependency, safe to fire whenever authenticated. */
export function useMyWorkAcrossOrg() {
  return useServiceQuery(
    queryKeyRegistry.collaboration.myWorkOrg(),
    (service) => service.getMyWorkAcrossOrg(),
    { staleTime: 30_000 },
  );
}

/** Clarification/conflict issues assigned to the current user, across every event in the org. */
export function useMyIssuesAcrossOrg() {
  return useServiceQuery(
    queryKeyRegistry.collaboration.myIssuesOrg(),
    (service) => service.getMyIssuesAcrossOrg(),
    { staleTime: 30_000 },
  );
}

/** Unassigned clarification/conflict issues across the org — event-level blockers nobody's claimed. */
export function useUnassignedIssuesAcrossOrg() {
  return useServiceQuery(
    queryKeyRegistry.collaboration.unassignedIssuesOrg(),
    (service) => service.getUnassignedIssuesAcrossOrg(),
    { staleTime: 30_000 },
  );
}

export function useWorkComments(
  eventId?: string,
  contextType?: string,
  contextId?: string,
) {
  return useServiceQuery(
    queryKeyRegistry.collaboration.comments(
      eventId ?? "",
      contextType ?? "",
      contextId ?? "",
    ),
    (service) => service.getComments(eventId!, contextType!, contextId!),
    { enabled: Boolean(eventId && contextType && contextId) },
  );
}

export function useAddWorkComment(
  eventId?: string,
  contextType?: string,
  contextId?: string,
) {
  return useServiceMutation(
    (service, body: string) =>
      service.addComment(eventId!, contextType!, contextId!, body),
    {
      invalidateQueries: () => [
        queryKeyRegistry.collaboration.comments(
          eventId ?? "",
          contextType ?? "",
          contextId ?? "",
        ),
        queryKeyRegistry.collaboration.activity(eventId ?? ""),
      ],
    },
  );
}

export function useEventActivity(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.collaboration.activity(eventId ?? ""),
    (service) => service.getActivity(eventId!),
    { enabled: Boolean(eventId) },
  );
}

export function useEventNotifications(eventId?: string) {
  const queryKey = eventId
    ? queryKeyRegistry.collaboration.notifications(eventId)
    : queryKeyRegistry.notifications.list();
  return useServiceQuery(
    queryKey,
    (service) => service.getNotifications(eventId),
    { refetchInterval: 60_000 },
  );
}

export function useEventWorkItems(eventId?: string, stage?: string) {
  return useServiceQuery(
    queryKeyRegistry.collaboration.workItems(eventId ?? "", stage ?? "all"),
    (service) => service.listWorkItems(eventId!, stage),
    { enabled: Boolean(eventId), refetchInterval: 30_000 },
  );
}

export function useMarkNotificationRead(eventId?: string) {
  return useServiceMutation(
    (service, notificationId: string) =>
      service.markNotificationRead(eventId, notificationId),
    {
      invalidateQueries: () => [
        eventId
          ? queryKeyRegistry.collaboration.notifications(eventId)
          : queryKeyRegistry.notifications.list(),
      ],
    },
  );
}

export function useMarkAllNotificationsRead(eventId?: string) {
  return useServiceMutation(
    (service) => service.markAllNotificationsRead(eventId),
    {
      invalidateQueries: () => [
        eventId
          ? queryKeyRegistry.collaboration.notifications(eventId)
          : queryKeyRegistry.notifications.list(),
      ],
    },
  );
}

export function useCreateWorkItem(eventId?: string) {
  return useServiceMutation(
    (service, payload: CreateWorkItemPayload) =>
      service.createWorkItem(eventId!, payload),
    {
      invalidateQueries: () => [
        queryKeyRegistry.collaboration.myWork(eventId ?? ""),
        ["collaboration", eventId ?? "", "work-items"],
        queryKeyRegistry.collaboration.activity(eventId ?? ""),
        queryKeyRegistry.collaboration.notifications(eventId ?? ""),
      ],
    },
  );
}

export function useUpdateWorkItem(eventId?: string) {
  return useServiceMutation(
    (service, payload: UpdateWorkItemPayload) =>
      service.updateWorkItem(eventId!, payload),
    {
      invalidateQueries: () => [
        queryKeyRegistry.collaboration.myWork(eventId ?? ""),
        ["collaboration", eventId ?? "", "work-items"],
        queryKeyRegistry.collaboration.activity(eventId ?? ""),
        queryKeyRegistry.collaboration.notifications(eventId ?? ""),
      ],
    },
  );
}

export function useServiceCoordination(eventId?: string, serviceId?: string) {
  return useServiceQuery(
    queryKeyRegistry.collaboration.serviceWorkspace(
      eventId ?? "",
      serviceId ?? "",
    ),
    (service) => service.getServiceWorkspace(eventId!, serviceId!),
    { enabled: Boolean(eventId && serviceId) },
  );
}

export function useAssignServiceOwner(eventId?: string, serviceId?: string) {
  return useServiceMutation(
    (service, teamMemberId: string | null) =>
      service.assignServiceOwner(eventId!, serviceId!, teamMemberId),
    {
      invalidateQueries: () => [
        queryKeyRegistry.collaboration.serviceWorkspace(
          eventId ?? "",
          serviceId ?? "",
        ),
        queryKeyRegistry.collaboration.myWork(eventId ?? ""),
        queryKeyRegistry.collaboration.activity(eventId ?? ""),
        queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId ?? ""),
      ],
    },
  );
}

export function useSaveServiceBrief(eventId?: string, serviceId?: string) {
  return useServiceMutation(
    (service, briefJson: string) =>
      service.saveServiceBrief(eventId!, serviceId!, briefJson),
    {
      invalidateQueries: () => [
        queryKeyRegistry.collaboration.serviceWorkspace(
          eventId ?? "",
          serviceId ?? "",
        ),
        queryKeyRegistry.collaboration.activity(eventId ?? ""),
      ],
    },
  );
}

export function useCreateServiceTask(eventId?: string, serviceId?: string) {
  return useServiceMutation(
    (
      service,
      payload: {
        readonly title: string;
        readonly description?: string | null;
        readonly priority?: string | null;
        readonly assignedTo?: string | null;
        readonly dueDate?: string | null;
      },
    ) => service.createServiceTask(eventId!, serviceId!, payload),
    {
      invalidateQueries: () => [
        queryKeyRegistry.collaboration.serviceWorkspace(
          eventId ?? "",
          serviceId ?? "",
        ),
        queryKeyRegistry.collaboration.myWork(eventId ?? ""),
        queryKeyRegistry.collaboration.activity(eventId ?? ""),
      ],
    },
  );
}

export function useUpdateServiceTask(eventId?: string, serviceId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly taskId: string;
        readonly title?: string;
        readonly description?: string | null;
        readonly clearDescription?: boolean;
        readonly status?: string;
        readonly blockedReason?: string | null;
        readonly clearBlockedReason?: boolean;
        readonly priority?: string;
        readonly assignedTo?: string | null;
        readonly clearAssignedTo?: boolean;
        readonly dueDate?: string | null;
        readonly clearDueDate?: boolean;
      },
    ) =>
      service.updateServiceTask(eventId!, serviceId!, input.taskId, {
        title: input.title,
        description: input.description,
        clearDescription: input.clearDescription,
        status: input.status,
        blockedReason: input.blockedReason,
        clearBlockedReason: input.clearBlockedReason,
        priority: input.priority,
        assignedTo: input.assignedTo,
        clearAssignedTo: input.clearAssignedTo,
        dueDate: input.dueDate,
        clearDueDate: input.clearDueDate,
      }),
    {
      invalidateQueries: () => [
        queryKeyRegistry.collaboration.serviceWorkspace(
          eventId ?? "",
          serviceId ?? "",
        ),
        queryKeyRegistry.collaboration.myWork(eventId ?? ""),
        queryKeyRegistry.collaboration.activity(eventId ?? ""),
      ],
    },
  );
}
