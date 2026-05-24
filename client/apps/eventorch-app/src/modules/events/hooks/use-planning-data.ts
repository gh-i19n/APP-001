import { queryKeyRegistry } from '@/lib/react-query/query-keys';
import { createServiceHooks } from '@/lib/react-query/use-service-query';
import { dependencies } from '@/lib/tools/dependencies';
import type { PlanningBudgetService } from '../services/planning-budget.service';
import type { RisksService } from '../services/risks.service';
import type { ReviewService } from '../services/review.service';

const { useServiceQuery: useBudgetQuery } =
  createServiceHooks<PlanningBudgetService>(dependencies.PLANNING_BUDGET_SERVICE);

const { useServiceQuery: useRisksQuery } =
  createServiceHooks<RisksService>(dependencies.RISKS_SERVICE);

const { useServiceQuery: useReviewQuery, useServiceMutation: useReviewMutation } =
  createServiceHooks<ReviewService>(dependencies.REVIEW_SERVICE);

export function useBudget(eventId: string) {
  return useBudgetQuery(
    queryKeyRegistry.planning.budget(eventId),
    (service) => service.getBudget(eventId),
    { staleTime: 60_000 },
  );
}

export function useRisks(eventId: string) {
  return useRisksQuery(
    queryKeyRegistry.planning.risks(eventId),
    (service) => service.getRisks(eventId),
    { staleTime: 60_000 },
  );
}

export function useReviewItems(eventId: string) {
  return useReviewQuery(
    queryKeyRegistry.planning.reviewItems(eventId),
    (service) => service.getReviewItems(eventId),
    { staleTime: 30_000 },
  );
}

export function useUpdateReviewItemMutation() {
  return useReviewMutation(
    (
      service,
      payload: {
        eventId: string;
        itemId: string;
        data: Parameters<ReviewService['updateReviewItem']>[2];
      },
    ) => service.updateReviewItem(payload.eventId, payload.itemId, payload.data),
    {
      invalidateQueries: (_data, variables) => [
        queryKeyRegistry.planning.reviewItems(variables.eventId),
      ],
    },
  );
}
