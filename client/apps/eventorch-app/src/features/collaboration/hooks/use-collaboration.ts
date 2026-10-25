"use client";

import type { CollaborationService } from "@/features/collaboration/services/collaboration.service";

import { createServiceHooks } from "@/infrastructure/query/use-service-query";
import { dependencies } from "@/infrastructure/services/dependencies";
import type {
  AddLeadershipCommentPayload,
  AddPackageCommentPayload,
  AddTeamCommentPayload,
  CreateTaskPayload,
  NotificationFeedOptions,
  UpdateTaskPayload,
} from "@eventorch/api/contracts/collaboration";
import { useQueryClient } from "@tanstack/react-query";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<CollaborationService>(dependencies.COLLABORATION_SERVICE);

export function useMyWork(eventId?: string) {
  return useServiceQuery(
    collaborationQueryKeys.collaboration.myWork(eventId ?? ""),
    (service) => service.getMyWork(eventId!),
    { enabled: Boolean(eventId) },
  );
}

/** Org-wide counterpart to useMyWork — no eventId dependency, safe to fire whenever authenticated. */
export function useMyWorkAcrossOrg() {
  return useServiceQuery(
    collaborationQueryKeys.collaboration.myWorkOrg(),
    (service) => service.getMyWorkAcrossOrg(),
    { staleTime: 30_000 },
  );
}

/** Clarification/conflict issues assigned to the current user, across every event in the org. */
export function useMyIssuesAcrossOrg() {
  return useServiceQuery(
    collaborationQueryKeys.collaboration.myIssuesOrg(),
    (service) => service.getMyIssuesAcrossOrg(),
    { staleTime: 30_000 },
  );
}

/** Unassigned clarification/conflict issues across the org — event-level blockers nobody's claimed. */
export function useUnassignedIssuesAcrossOrg() {
  return useServiceQuery(
    collaborationQueryKeys.collaboration.unassignedIssuesOrg(),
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
    collaborationQueryKeys.collaboration.comments(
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
        collaborationQueryKeys.collaboration.comments(
          eventId ?? "",
          contextType ?? "",
          contextId ?? "",
        ),
        collaborationQueryKeys.collaboration.activity(eventId ?? ""),
      ],
    },
  );
}

export function useEventActivity(eventId?: string) {
  return useServiceQuery(
    collaborationQueryKeys.collaboration.activity(eventId ?? ""),
    (service) => service.getActivity(eventId!),
    { enabled: Boolean(eventId) },
  );
}

/** Loads the package's contextual conversation and factual history. */
export function usePackageCollaboration(eventId?: string, packageId?: string) {
  return useServiceQuery(
    collaborationQueryKeys.collaboration.packageCollaboration(
      eventId ?? "",
      packageId ?? "",
    ),
    (service) => service.getPackageCollaboration(eventId!, packageId!),
    { enabled: Boolean(eventId && packageId), refetchInterval: 60_000 },
  );
}

/** Loads one package's private Lead Planner ↔ Package Lead thread. */
export function usePackageLeadership(eventId?: string, packageId?: string) {
  return useServiceQuery(
    collaborationQueryKeys.collaboration.packageLeadership(
      eventId ?? "",
      packageId ?? "",
    ),
    (service) => service.getPackageLeadership(eventId!, packageId!),
    { enabled: Boolean(eventId && packageId), refetchInterval: 60_000 },
  );
}

/** Posts a leadership message and refreshes only that thread and notifications. */
export function useAddLeadershipComment(eventId?: string, packageId?: string) {
  return useServiceMutation(
    (service, payload: AddLeadershipCommentPayload) =>
      service.addLeadershipComment(eventId!, packageId!, payload),
    {
      invalidateQueries: () => [
        collaborationQueryKeys.collaboration.packageLeadership(
          eventId ?? "",
          packageId ?? "",
        ),
        collaborationQueryKeys.collaboration.notifications(eventId ?? ""),
      ],
    },
  );
}

/** Corrects one leadership comment without discarding the editor draft on failure. */
export function useEditLeadershipComment(eventId?: string, packageId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly commentId: string;
        readonly expectedVersion: number;
        readonly body: string;
      },
    ) =>
      service.editLeadershipComment(
        eventId!,
        packageId!,
        input.commentId,
        input.expectedVersion,
        input.body,
      ),
    {
      invalidateQueries: () => [
        collaborationQueryKeys.collaboration.packageLeadership(
          eventId ?? "",
          packageId ?? "",
        ),
      ],
    },
  );
}

/** Removes one leadership comment version through the same package boundary. */
export function useDeleteLeadershipComment(
  eventId?: string,
  packageId?: string,
) {
  return useServiceMutation(
    (
      service,
      input: { readonly commentId: string; readonly expectedVersion: number },
    ) =>
      service.deleteLeadershipComment(
        eventId!,
        packageId!,
        input.commentId,
        input.expectedVersion,
      ),
    {
      invalidateQueries: () => [
        collaborationQueryKeys.collaboration.packageLeadership(
          eventId ?? "",
          packageId ?? "",
        ),
        collaborationQueryKeys.collaboration.notifications(eventId ?? ""),
      ],
    },
  );
}

/** Loads one package's team thread for active package-team members. */
export function usePackageTeamThread(eventId?: string, packageId?: string) {
  return useServiceQuery(
    collaborationQueryKeys.collaboration.packageTeam(
      eventId ?? "",
      packageId ?? "",
    ),
    (service) => service.getPackageTeam(eventId!, packageId!),
    { enabled: Boolean(eventId && packageId), refetchInterval: 60_000 },
  );
}

/** Posts a team message and refreshes only that thread and notifications. */
export function useAddTeamComment(eventId?: string, packageId?: string) {
  return useServiceMutation(
    (service, payload: AddTeamCommentPayload) =>
      service.addTeamComment(eventId!, packageId!, payload),
    {
      invalidateQueries: () => [
        collaborationQueryKeys.collaboration.packageTeam(
          eventId ?? "",
          packageId ?? "",
        ),
        collaborationQueryKeys.collaboration.notifications(eventId ?? ""),
      ],
    },
  );
}

/** Corrects one team comment without discarding the editor draft on failure. */
export function useEditTeamComment(eventId?: string, packageId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly commentId: string;
        readonly expectedVersion: number;
        readonly body: string;
      },
    ) =>
      service.editTeamComment(
        eventId!,
        packageId!,
        input.commentId,
        input.expectedVersion,
        input.body,
      ),
    {
      invalidateQueries: () => [
        collaborationQueryKeys.collaboration.packageTeam(
          eventId ?? "",
          packageId ?? "",
        ),
      ],
    },
  );
}

/** Removes one team comment version through the same package boundary. */
export function useDeleteTeamComment(eventId?: string, packageId?: string) {
  return useServiceMutation(
    (
      service,
      input: { readonly commentId: string; readonly expectedVersion: number },
    ) =>
      service.deleteTeamComment(
        eventId!,
        packageId!,
        input.commentId,
        input.expectedVersion,
      ),
    {
      invalidateQueries: () => [
        collaborationQueryKeys.collaboration.packageTeam(
          eventId ?? "",
          packageId ?? "",
        ),
      ],
    },
  );
}

/** Posts a package update and refreshes both package and event histories. */
export function useAddPackageComment(eventId?: string, packageId?: string) {
  return useServiceMutation(
    (service, payload: AddPackageCommentPayload) =>
      service.addPackageComment(eventId!, packageId!, payload),
    {
      invalidateQueries: () => [
        collaborationQueryKeys.collaboration.packageCollaboration(
          eventId ?? "",
          packageId ?? "",
        ),
        collaborationQueryKeys.collaboration.activity(eventId ?? ""),
        collaborationQueryKeys.collaboration.notifications(eventId ?? ""),
      ],
    },
  );
}

/** Corrects one comment without discarding the editor draft on failure. */
export function useEditPackageComment(eventId?: string, packageId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly commentId: string;
        readonly expectedVersion: number;
        readonly body: string;
      },
    ) =>
      service.editPackageComment(
        eventId!,
        packageId!,
        input.commentId,
        input.expectedVersion,
        input.body,
      ),
    {
      invalidateQueries: () => [
        collaborationQueryKeys.collaboration.packageCollaboration(
          eventId ?? "",
          packageId ?? "",
        ),
        collaborationQueryKeys.collaboration.activity(eventId ?? ""),
      ],
    },
  );
}

/** Removes one current comment version through the same package boundary. */
export function useDeletePackageComment(eventId?: string, packageId?: string) {
  return useServiceMutation(
    (
      service,
      input: { readonly commentId: string; readonly expectedVersion: number },
    ) =>
      service.deletePackageComment(
        eventId!,
        packageId!,
        input.commentId,
        input.expectedVersion,
      ),
    {
      invalidateQueries: () => [
        collaborationQueryKeys.collaboration.packageCollaboration(
          eventId ?? "",
          packageId ?? "",
        ),
        collaborationQueryKeys.collaboration.activity(eventId ?? ""),
      ],
    },
  );
}

export function useEventNotifications(
  eventId?: string,
  options: NotificationFeedOptions = {},
) {
  const page = options.page ?? 0;
  const size = options.size ?? 8;
  const unreadOnly = options.unreadOnly ?? false;
  const queryKey = eventId
    ? [
        ...collaborationQueryKeys.collaboration.notifications(eventId),
        page,
        size,
        unreadOnly,
      ]
    : notificationsQueryKeys.notifications.list(page, size, unreadOnly);
  return useServiceQuery(
    queryKey,
    (service) => service.getNotifications(eventId, { page, size, unreadOnly }),
    { refetchInterval: 60_000 },
  );
}

export function useEventTasks(eventId?: string, stage?: string) {
  return useServiceQuery(
    collaborationQueryKeys.collaboration.tasks(eventId ?? "", stage ?? "all"),
    (service) => service.listTasks(eventId!, stage),
    { enabled: Boolean(eventId), refetchInterval: 30_000 },
  );
}

export function useMarkNotificationRead(eventId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, notificationId: string) =>
      service.markNotificationRead(eventId, notificationId),
    {
      invalidateQueries: () => [
        notificationsQueryKeys.notifications.all(),
        ...(eventId
          ? [collaborationQueryKeys.collaboration.notifications(eventId)]
          : []),
      ],
      onSuccess: async () => {
        if (!eventId) {
          await queryClient.invalidateQueries({
            predicate: (query) =>
              query.queryKey[0] === "collaboration" &&
              query.queryKey[2] === "notifications",
          });
        }
      },
    },
  );
}

export function useMarkAllNotificationsRead(eventId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service) => service.markAllNotificationsRead(eventId),
    {
      invalidateQueries: () => [
        notificationsQueryKeys.notifications.all(),
        ...(eventId
          ? [collaborationQueryKeys.collaboration.notifications(eventId)]
          : []),
      ],
      onSuccess: async () => {
        if (!eventId) {
          await queryClient.invalidateQueries({
            predicate: (query) =>
              query.queryKey[0] === "collaboration" &&
              query.queryKey[2] === "notifications",
          });
        }
      },
    },
  );
}

export function useCreateTask(eventId?: string) {
  return useServiceMutation(
    (service, payload: CreateTaskPayload) =>
      service.createTask(eventId!, payload),
    {
      invalidateQueries: () => [
        collaborationQueryKeys.collaboration.myWork(eventId ?? ""),
        ["collaboration", eventId ?? "", "tasks"],
        deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
          eventId ?? "",
        ),
        collaborationQueryKeys.collaboration.activity(eventId ?? ""),
        collaborationQueryKeys.collaboration.notifications(eventId ?? ""),
      ],
    },
  );
}

export function useUpdateTask(eventId?: string) {
  return useServiceMutation(
    (service, payload: UpdateTaskPayload) =>
      service.updateTask(eventId!, payload),
    {
      invalidateQueries: () => [
        collaborationQueryKeys.collaboration.myWork(eventId ?? ""),
        ["collaboration", eventId ?? "", "tasks"],
        deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
          eventId ?? "",
        ),
        eventWorkspaceQueryKeys.events.stageReadiness(
          eventId ?? "",
          "COORDINATION",
        ),
        collaborationQueryKeys.collaboration.activity(eventId ?? ""),
        collaborationQueryKeys.collaboration.notifications(eventId ?? ""),
      ],
    },
  );
}

import { collaborationQueryKeys } from "@/features/collaboration/services/query-keys";
import { deliveryPackagesQueryKeys } from "@/features/delivery-packages/services/query-keys";
import { eventWorkspaceQueryKeys } from "@/features/event-workspace/services/query-keys";
import { notificationsQueryKeys } from "@/features/notifications/services/query-keys";
