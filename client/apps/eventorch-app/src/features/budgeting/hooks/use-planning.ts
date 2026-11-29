import { budgetingQueryKeys } from "@/features/budgeting/services/query-keys";
import { deliveryPackagesQueryKeys } from "@/features/delivery-packages/services/query-keys";
import { eventWorkspaceQueryKeys } from "@/features/event-workspace/services/query-keys";
import { createServiceHooks } from "@/infrastructure/query/use-service-query";
import { dependencies } from "@/infrastructure/services/dependencies";
import type { BudgetingPlanningService } from "../services/planning-service";

const { useServiceMutation } = createServiceHooks<BudgetingPlanningService>(
  dependencies.PLANNING_BUDGETING,
);

/** Saves the Concept commercial target and ceiling, then refreshes its gates. */
export function useSaveCommercialGuardrailMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly currency: string;
        readonly targetAmount?: number;
        readonly ceilingAmount: number;
        readonly assumptions?: string;
      },
    ) => service.saveCommercialGuardrail(eventId!, input),
    {
      invalidateQueries: () =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              budgetingQueryKeys.planning.commercialGuardrail(eventId),
              eventWorkspaceQueryKeys.events.stageReadiness(eventId, "CONCEPT"),
            ]
          : [],
    },
  );
}

/** Confirms the commercial guardrail used in the immutable Concept snapshot. */
export function useConfirmCommercialGuardrailMutation(eventId?: string) {
  return useServiceMutation(
    (service) => service.confirmCommercialGuardrail(eventId!),
    {
      invalidateQueries: () =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              budgetingQueryKeys.planning.commercialGuardrail(eventId),
              eventWorkspaceQueryKeys.events.stageReadiness(eventId, "CONCEPT"),
            ]
          : [],
    },
  );
}

/** Reopens confirmed spending authority for a deliberate Concept amendment. */
export function useReopenCommercialGuardrailMutation(eventId?: string) {
  return useServiceMutation(
    (service) => service.reopenCommercialGuardrail(eventId!),
    {
      invalidateQueries: () =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              budgetingQueryKeys.planning.commercialGuardrail(eventId),
              eventWorkspaceQueryKeys.events.stageReadiness(eventId, "CONCEPT"),
            ]
          : [],
    },
  );
}
