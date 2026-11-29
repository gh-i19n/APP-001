"use client";

import type { ApprovalService } from "@/features/approvals/services/approval.service";

import { createServiceHooks } from "@/infrastructure/query/use-service-query";
import { dependencies } from "@/infrastructure/services/dependencies";
import type {
  AddRecipientPayload,
  CreateApprovalPayload,
  SendApprovalPayload,
  SendConceptApprovalPayload,
} from "@eventorch/api/contracts/approval";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<ApprovalService>(dependencies.APPROVAL_SERVICE);

export function useApprovals(eventId?: string) {
  return useServiceQuery(
    approvalsQueryKeys.planning.approvals(eventId ?? "none"),
    (service) => service.list(eventId!),
    { enabled: Boolean(eventId) },
  );
}

export function useConceptApprovalSummary(eventId?: string) {
  return useServiceQuery(
    [
      ...approvalsQueryKeys.planning.approvals(eventId ?? "none"),
      "concept-summary",
    ],
    (service) => service.getConceptSummary(eventId!),
    { enabled: Boolean(eventId) },
  );
}

/**
 * Derives whether the client has approved the event concept from the same
 * approvals list every other approval UI reads — the canonical source for
 * any feature gated on concept approval (e.g. workstream generation).
 */
export function useConceptApprovalStatus(eventId?: string) {
  const query = useApprovals(eventId);
  const conceptApprovals = (query.data ?? []).filter(
    (approval) => approval.subjectType === "EVENT_PLAN",
  );
  return {
    ...query,
    approved: conceptApprovals.some(
      (approval) => approval.status === "APPROVED",
    ),
    latest: conceptApprovals[0] ?? null,
  };
}

export function useWithdrawApprovalMutation(eventId?: string) {
  return useServiceMutation(
    (service, approvalId: string) => service.withdraw(eventId!, approvalId),
    {
      invalidateQueries: () =>
        eventId
          ? [
              approvalsQueryKeys.planning.approvals(eventId),
              financialControlQueryKeys.planning.controlCentre(eventId),
            ]
          : [],
    },
  );
}

export function useCreateApprovalMutation(eventId?: string) {
  return useServiceMutation(
    (service, payload: CreateApprovalPayload) =>
      service.create(eventId!, payload),
    {
      invalidateQueries: () =>
        eventId ? [approvalsQueryKeys.planning.approvals(eventId)] : [],
    },
  );
}

export function useSendApprovalMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly approvalId: string;
        readonly payload?: SendApprovalPayload;
      },
    ) => service.send(eventId!, input.approvalId, input.payload),
    {
      invalidateQueries: () =>
        eventId ? [approvalsQueryKeys.planning.approvals(eventId)] : [],
    },
  );
}

export function useSendConceptApprovalMutation(eventId?: string) {
  return useServiceMutation(
    (service, payload: SendConceptApprovalPayload) =>
      service.sendConcept(eventId!, payload),
    {
      invalidateQueries: () =>
        eventId
          ? [
              approvalsQueryKeys.planning.approvals(eventId),
              eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              ),
            ]
          : [],
    },
  );
}

export function useRetryConceptHandoverMutation(eventId?: string) {
  return useServiceMutation(
    (service) => service.retryConceptHandover(eventId!),
    {
      invalidateQueries: () =>
        eventId
          ? [
              eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              ),
            ]
          : [],
    },
  );
}

export function useAddRecipientMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly approvalId: string;
        readonly payload: AddRecipientPayload;
      },
    ) => service.addRecipient(eventId!, input.approvalId, input.payload),
    {
      invalidateQueries: () =>
        eventId ? [approvalsQueryKeys.planning.approvals(eventId)] : [],
    },
  );
}

export function useRemoveRecipientMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: { readonly approvalId: string; readonly recipientId: string },
    ) => service.removeRecipient(eventId!, input.approvalId, input.recipientId),
    {
      invalidateQueries: () =>
        eventId ? [approvalsQueryKeys.planning.approvals(eventId)] : [],
    },
  );
}

import { approvalsQueryKeys } from "@/features/approvals/services/query-keys";
import { eventWorkspaceQueryKeys } from "@/features/event-workspace/services/query-keys";
import { financialControlQueryKeys } from "@/features/financial-control/services/query-keys";
