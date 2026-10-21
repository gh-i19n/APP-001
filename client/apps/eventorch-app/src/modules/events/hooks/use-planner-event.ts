import { useCallback } from "react";
import { useQueryClient } from "@tanstack/react-query";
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
  EventStage,
  StageTransitionPayload,
  UpdateEventPayload,
} from "../types/orchestration";
import type {
  AddTeamMemberPayload,
  UpdateTeamMemberPayload,
} from "../types/corporate-planning";
import type { EventCustomRole, EventRoleDraft } from "../types/event-roles";
import type { EventRisk, EventRiskDraft, EventRiskStatus } from "../types/event-risk";
import { invalidateBudgetData } from "./use-budget";

const { useServiceMutation, useServiceQuery } =
  createServiceHooks<EventsService>(dependencies.EVENTS_SERVICE);

const eventRisksKey = (eventId: string) => ["event-risks", eventId] as const;

export function useEventRisks(eventId?: string) {
  return useServiceQuery(
    eventRisksKey(eventId ?? "none"),
    (service) => service.listEventRisks(eventId!),
    { enabled: Boolean(eventId), staleTime: 15_000, retry: false },
  );
}

export function useEventRiskActions(eventId: string) {
  const invalidateQueries = () => [
    eventRisksKey(eventId),
    queryKeyRegistry.events.stageReadiness(eventId, "COORDINATION"),
    queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId),
  ];
  const analyze = useServiceMutation(
    (service) => service.analyzeEventRisks(eventId), { invalidateQueries },
  );
  const suggest = useServiceMutation(
    (service) => service.suggestEventRisks(eventId), { invalidateQueries },
  );
  const headlines = useServiceMutation(
    (service) => service.refreshEventRiskHeadlines(eventId), { invalidateQueries },
  );
  const suggestRisks = suggest.mutateAsync;
  const refreshHeadlines = headlines.mutateAsync;
  const suggestWithAi = useCallback(async () => {
    const suggestedRisks = await suggestRisks(undefined);
    const candidateCount = suggestedRisks.filter(
      (risk) => risk.status === "CANDIDATE",
    ).length;
    try {
      return {
        risks: await refreshHeadlines(undefined),
        headlinesRefreshed: true,
        candidateCount,
      };
    } catch {
      return {
        risks: suggestedRisks,
        headlinesRefreshed: false,
        candidateCount,
      };
    }
  }, [refreshHeadlines, suggestRisks]);
  const create = useServiceMutation(
    (service, draft: EventRiskDraft) => service.createEventRisk(eventId, draft), { invalidateQueries },
  );
  const update = useServiceMutation(
    (service, value: { risk: EventRisk; draft: EventRiskDraft }) =>
      service.updateEventRisk(eventId, value.risk, value.draft), { invalidateQueries },
  );
  const decide = useServiceMutation(
    (service, value: { risk: EventRisk; status: EventRiskStatus; reason: string }) =>
      service.decideEventRisk(eventId, value.risk, value.status, value.reason), { invalidateQueries },
  );
  return { analyze, suggest, headlines, suggestWithAi, create, update, decide };
}

const eventRolesKey = (eventId: string) => ["event-roles", eventId] as const;

export function useEventRoles(eventId?: string) {
  return useServiceQuery(
    eventRolesKey(eventId ?? "none"),
    (service) => service.getEventRoles(eventId!),
    { enabled: Boolean(eventId), staleTime: 15_000, retry: false },
  );
}

export function useEventRoleActions(eventId: string) {
  const invalidateQueries = () => [eventRolesKey(eventId), queryKeyRegistry.events.detail(eventId)];
  const create = useServiceMutation(
    (service, draft: EventRoleDraft) => service.createEventRole(eventId, draft),
    { invalidateQueries },
  );
  const update = useServiceMutation(
    (service, value: { role: EventCustomRole; draft: EventRoleDraft }) =>
      service.updateEventRole(eventId, value.role, value.draft),
    { invalidateQueries },
  );
  const archive = useServiceMutation(
    (service, roleId: string) => service.archiveEventRole(eventId, roleId),
    { invalidateQueries },
  );
  const assign = useServiceMutation(
    (service, value: { roleId: string; teamMemberId: string; resourceId: string | null }) =>
      service.assignEventRole(eventId, value.roleId, value.teamMemberId, value.resourceId),
    { invalidateQueries },
  );
  const remove = useServiceMutation(
    (service, assignmentId: string) => service.removeEventRoleAssignment(eventId, assignmentId),
    { invalidateQueries },
  );
  return { create, update, archive, assign, remove };
}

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
      retry: false,
    },
  );
}

/** Loads the caller's effective event role and permissions for UI gating. */
export function useEventAuthorization(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.events.detail(eventId ?? "none"),
    (service) => service.getEvent(eventId!),
    { enabled: Boolean(eventId), staleTime: 30_000, retry: false },
  );
}

/** Loads the event authorization audit for governance users. */
export function useAuthorizationAudit(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.planning.authorizationAudit(eventId ?? "none"),
    (service) => service.getAuthorizationAudit(eventId!),
    { enabled: Boolean(eventId), staleTime: 15_000, retry: false },
  );
}

export function useEventList(
  parameters: EventListParameters = {},
  enabled = true,
) {
  return useServiceQuery(
    queryKeyRegistry.events.list(
      parameters as unknown as Record<string, string>,
    ),
    (service) => service.listEvents(parameters),
    {
      enabled,
      staleTime: 30_000,
    },
  );
}

export function useEventPortfolioSnapshot(asOf: string | null) {
  return useServiceQuery(
    queryKeyRegistry.events.portfolioSnapshot(asOf ?? 'timezone-unresolved'),
    (service) => service.getPortfolioSnapshot(asOf!),
    { enabled: Boolean(asOf), staleTime: 30_000 },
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
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, payload: UpdateEventPayload) => service.updateEvent(payload),
    {
      invalidateQueries: eventQueriesToRefresh,
      // Budget is a single source of truth: an Event-details budget edit
      // mirrors into the canonical EventBudget server-side, so every
      // budget/financial-control surface must refresh too, regardless of
      // which identifier (UUID or slug) it happens to be keyed by.
      onSuccess: () => invalidateBudgetData(queryClient),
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

export function useControlCentre(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.planning.controlCentre(eventId ?? "none"),
    (service) => service.getControlCentre(eventId ?? ""),
    {
      enabled: Boolean(eventId),
      staleTime: 30_000,
      retry: false,
    },
  );
}

export function useCloseoutChecklist(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.planning.closeoutChecklist(eventId ?? "none"),
    (service) => service.getCloseoutChecklist(eventId ?? ""),
    {
      enabled: Boolean(eventId),
      staleTime: 30_000,
      retry: false,
    },
  );
}

export function useStageReadiness(eventId?: string, stage?: EventStage) {
  return useServiceQuery(
    queryKeyRegistry.events.stageReadiness(eventId ?? "none", stage ?? "none"),
    (service) => service.getStageReadiness(eventId ?? "", stage ?? "CONCEPT"),
    {
      enabled: Boolean(eventId && stage),
      staleTime: 30_000,
      retry: false,
    },
  );
}

const stageQueriesToRefresh = (
  _data: unknown,
  payload: StageTransitionPayload,
) => [
  queryKeyRegistry.events.all,
  queryKeyRegistry.events.plannerBlueprint(),
  queryKeyRegistry.events.stageReadiness(payload.eventId, payload.stage),
  queryKeyRegistry.corporate.all,
];

export function useStartStageMutation() {
  return useServiceMutation(
    (service, payload: StageTransitionPayload) => service.startStage(payload),
    { invalidateQueries: stageQueriesToRefresh },
  );
}

export function useMarkStageReadyMutation() {
  return useServiceMutation(
    (service, payload: StageTransitionPayload) =>
      service.markStageReady(payload),
    { invalidateQueries: stageQueriesToRefresh },
  );
}

export function useCompleteStageMutation() {
  return useServiceMutation(
    (service, payload: StageTransitionPayload) =>
      service.completeStage(payload),
    { invalidateQueries: stageQueriesToRefresh },
  );
}

export function useConceptReopenImpact(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.planning.conceptReopenImpact(eventId ?? "none"),
    (service) => service.getConceptReopenImpact(eventId!),
    { enabled: Boolean(eventId), staleTime: 0 },
  );
}

export function useReopenConceptMutation(eventId?: string) {
  return useServiceMutation(
    (service, input: { readonly eventId: string; readonly reason: string }) =>
      service.reopenConcept(input.eventId, input.reason),
    {
      // Unlocking the concept changes the snapshot's conceptLocked flag and
      // concept readiness check — refresh the
      // surfaces that read them.
      invalidateQueries: () =>
        [
          queryKeyRegistry.events.all,
          queryKeyRegistry.corporate.all,
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          eventId
            ? queryKeyRegistry.events.stageReadiness(eventId, "CONCEPT")
            : null,
          eventId ? queryKeyRegistry.planning.approvals(eventId) : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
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

export function useUpdateOrgMemberMutation() {
  return useServiceMutation(
    (service, payload: { memberId: string; role: string }) =>
      service.updateOrganizationMember(payload.memberId, payload.role),
    {
      invalidateQueries: () => [
        queryKeyRegistry.organizations.users("current"),
      ],
    },
  );
}

export function useRemoveOrgMemberMutation() {
  return useServiceMutation(
    (service, memberId: string) => service.removeOrganizationMember(memberId),
    {
      invalidateQueries: () => [
        queryKeyRegistry.organizations.users("current"),
      ],
    },
  );
}

export function useEventTeamMembers(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.teamMembers(eventId ?? "none"),
    (service) => service.listTeamMembers(eventId!),
    { enabled: Boolean(eventId), staleTime: 60_000 },
  );
}

export function useAddTeamMemberMutation(eventId: string) {
  return useServiceMutation(
    (service, payload: AddTeamMemberPayload) =>
      service.addTeamMember(eventId, payload),
    {
      invalidateQueries: () => [
        queryKeyRegistry.corporate.teamMembers(eventId),
        queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId),
      ],
    },
  );
}

export function useUpdateTeamMemberMutation(eventId: string) {
  return useServiceMutation(
    (
      service,
      { memberId, ...payload }: UpdateTeamMemberPayload & { memberId: string },
    ) => service.updateTeamMember(eventId, memberId, payload),
    {
      invalidateQueries: () => [
        queryKeyRegistry.corporate.teamMembers(eventId),
        queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId),
      ],
    },
  );
}

export function useRemoveTeamMemberMutation(eventId: string) {
  return useServiceMutation(
    (service, memberId: string) => service.removeTeamMember(eventId, memberId),
    {
      invalidateQueries: () => [
        queryKeyRegistry.corporate.teamMembers(eventId),
        queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId),
      ],
    },
  );
}
