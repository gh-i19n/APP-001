import { conceptQueryKeys } from "@/features/concept/services/query-keys";
import { eventWorkspaceQueryKeys } from "@/features/event-workspace/services/query-keys";
import { riskManagementQueryKeys } from "@/features/risk-management/services/query-keys";
import { serviceEngagementsQueryKeys } from "@/features/service-engagements/services/query-keys";
import { createServiceHooks } from "@/infrastructure/query/use-service-query";
import { dependencies } from "@/infrastructure/services/dependencies";
import type { RiskManagementPlanningService } from "../services/planning-service";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<RiskManagementPlanningService>(
    dependencies.PLANNING_RISK_MANAGEMENT,
  );

export function useConvertOpenItemToRiskMutation(
  planId?: string,
  eventId?: string,
) {
  return useServiceMutation(
    (service, input: Parameters<typeof service.convertOpenItemToRisk>[1]) =>
      service.convertOpenItemToRisk(planId!, input),
    {
      invalidateQueries: () =>
        [
          eventId ? conceptQueryKeys.corporate.planningIssues(eventId) : null,
          eventId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              )
            : null,
          planId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId
            ? serviceEngagementsQueryKeys.corporate.services(planId)
            : null,
          planId ? conceptQueryKeys.corporate.readiness(planId) : null,
          planId
            ? riskManagementQueryKeys.corporate.openItemRiskConversions(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useOpenItemRiskConversions(planId?: string) {
  return useServiceQuery(
    riskManagementQueryKeys.corporate.openItemRiskConversions(planId ?? "none"),
    (service) => service.getOpenItemRiskConversions(planId!),
    { staleTime: 30_000, enabled: !!planId },
  );
}

export function useCorporateRisks(planId?: string) {
  return useServiceQuery(
    riskManagementQueryKeys.corporate.risks(planId ?? "none"),
    (service) => service.getRiskItems(planId!),
    { staleTime: 60_000, enabled: !!planId },
  );
}
