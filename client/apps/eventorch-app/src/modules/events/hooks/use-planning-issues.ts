import { queryKeyRegistry } from '@/lib/react-query/query-keys';
import { createServiceHooks } from '@/lib/react-query/use-service-query';
import { dependencies } from '@/lib/tools/dependencies';
import type { CorporateEventPlanService } from '../services/corporate-event-plan.service';
import type {
  PlanningIssue,
  ResolvePlanningIssueResult,
} from '../types/corporate-planning';

export type { PlanningIssue, ResolvePlanningIssueResult };

const { useServiceMutation, useServiceQuery } =
  createServiceHooks<CorporateEventPlanService>(dependencies.CORPORATE_EVENT_PLAN_SERVICE);

const planningIssueQueriesToRefresh = (eventId: string) => [
  queryKeyRegistry.planning.issues(eventId),
  queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId),
];

export function useOpenPlanningIssues(eventId: string | undefined) {
  return useServiceQuery(
    queryKeyRegistry.planning.issues(eventId ?? 'none'),
    (service) => service.getOpenPlanningIssues(eventId!),
    { enabled: !!eventId, staleTime: 15_000 },
  );
}

export function useResolveIssueMutation(eventId: string | undefined) {
  return useServiceMutation(
    (
      service,
      input: { readonly issueId: string; readonly answer: Record<string, unknown> },
    ) => {
      if (!eventId) throw new Error('No event selected');
      return service.resolvePlanningIssue({ eventId, ...input });
    },
    {
      invalidateQueries: () => eventId ? planningIssueQueriesToRefresh(eventId) : [],
    },
  );
}

export function useDismissIssueMutation(eventId: string | undefined) {
  return useServiceMutation(
    (service, issueId: string) => {
      if (!eventId) throw new Error('No event selected');
      return service.dismissPlanningIssue({ eventId, issueId });
    },
    {
      invalidateQueries: () => eventId ? planningIssueQueriesToRefresh(eventId) : [],
    },
  );
}
