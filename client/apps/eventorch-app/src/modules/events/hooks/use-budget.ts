"use client";

import { useQueryClient, type QueryClient } from "@tanstack/react-query";
import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { dependencies } from "@/lib/tools/dependencies";
import type { BudgetService } from "../services/budget.service";
import type {
  AddBudgetLinePayload,
  SendBudgetForApprovalPayload,
  UpdateBudgetLinePayload,
  UpsertBudgetPayload,
} from "../types/budget";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<BudgetService>(dependencies.BUDGET_SERVICE);

/**
 * Budget is read under different identifiers on different pages (UUID vs.
 * slug — the URL is canonicalized to a slug post-navigation), so exact-key
 * invalidation can silently miss a live surface keyed by the other
 * identifier. Match by shape instead of by the identifier's exact value:
 * every budget/financial-control query looks like
 * `["planning", <anyIdentifier>, "budget" | "financial-control"]`.
 */
export function invalidateBudgetData(queryClient: QueryClient) {
  void queryClient.invalidateQueries({
    predicate: (query) =>
      query.queryKey[0] === "planning" &&
      (query.queryKey[2] === "budget" ||
        query.queryKey[2] === "financial-control"),
  });
}

export function useBudget(eventId: string | undefined) {
  return useServiceQuery(
    queryKeyRegistry.planning.budget(eventId ?? ""),
    (service) => service.getBudget(eventId!),
    {
      enabled: !!eventId,
      // Budget is a hot, collaboratively-edited value shared across three
      // surfaces — never serve a cached value on remount, always refetch.
      staleTime: 0,
    },
  );
}

export function useUpsertBudget(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, payload: UpsertBudgetPayload) =>
      service.upsertBudget(eventId!, payload),
    {
      // The canonical budget mirrors back onto the Event's planning fields
      // server-side, so refresh the event blueprint + dashboard snapshot
      // that feed the Overview hero and Event-details form defaults too.
      invalidateQueries: () => [
        queryKeyRegistry.events.all,
        queryKeyRegistry.corporate.all,
      ],
      onSuccess: () => invalidateBudgetData(queryClient),
    },
  );
}

export function useAddBudgetLine(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, payload: AddBudgetLinePayload) =>
      service.addLine(eventId!, payload),
    { onSuccess: () => invalidateBudgetData(queryClient) },
  );
}

export function useUpdateBudgetLine(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (
      service,
      variables: { lineId: string; payload: UpdateBudgetLinePayload },
    ) => service.updateLine(eventId!, variables.lineId, variables.payload),
    { onSuccess: () => invalidateBudgetData(queryClient) },
  );
}

export function useRemoveBudgetLine(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, lineId: string) => service.removeLine(eventId!, lineId),
    { onSuccess: () => invalidateBudgetData(queryClient) },
  );
}

export function useBudgetVersions(eventId: string | undefined) {
  return useServiceQuery(
    // Shape ["planning", id, "budget", "versions"] is deliberately covered by
    // invalidateBudgetData, so version history refreshes with every budget
    // mutation without extra wiring.
    [...queryKeyRegistry.planning.budget(eventId ?? ""), "versions"],
    (service) => service.getVersions(eventId!),
    { enabled: !!eventId, staleTime: 0 },
  );
}

export function useSendBudgetForApproval(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, payload: SendBudgetForApprovalPayload) =>
      service.sendForApproval(eventId!, payload),
    {
      invalidateQueries: () =>
        eventId ? [queryKeyRegistry.planning.approvals(eventId)] : [],
      onSuccess: () => invalidateBudgetData(queryClient),
    },
  );
}

export function useReopenBudget(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation((service) => service.reopen(eventId!), {
    invalidateQueries: () =>
      eventId ? [queryKeyRegistry.planning.approvals(eventId)] : [],
    onSuccess: () => invalidateBudgetData(queryClient),
  });
}

/**
 * Whether the approved Concept estimate has anything left to import — lets
 * the "Import as budget lines" action reflect its actual state (nothing to
 * do vs. new lines available) instead of staying permanently active.
 */
export function usePendingEstimateImport(eventId: string | undefined) {
  return useServiceQuery(
    queryKeyRegistry.planning.pendingEstimateImport(eventId ?? ""),
    (service) => service.pendingImport(eventId!),
    { enabled: !!eventId },
  );
}

/**
 * One-shot, idempotent import of the approved Concept estimate's lines into
 * the Coordination budget (repeat runs only add refs not present yet).
 */
export function useSeedBudgetFromEstimate(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service) => service.seedFromEstimate(eventId!),
    { onSuccess: () => invalidateBudgetData(queryClient) },
  );
}

/**
 * Linking a service to a budget line changes where its commitments roll up
 * and feeds the Coordination readiness check ("critical services are
 * budgeted"), so refresh the service surfaces alongside the budget shape.
 */
export function useLinkServiceToBudgetLine(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, variables: { serviceId: string; budgetLineId: string }) =>
      service.linkService(eventId!, variables.serviceId, variables.budgetLineId),
    {
      invalidateQueries: () => [queryKeyRegistry.corporate.all],
      onSuccess: () => invalidateBudgetData(queryClient),
    },
  );
}

export function useUnlinkServiceFromBudgetLine(eventId: string | undefined) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, serviceId: string) => service.unlinkService(eventId!, serviceId),
    {
      invalidateQueries: () => [queryKeyRegistry.corporate.all],
      onSuccess: () => invalidateBudgetData(queryClient),
    },
  );
}
