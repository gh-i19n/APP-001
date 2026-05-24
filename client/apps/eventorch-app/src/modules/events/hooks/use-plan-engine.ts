import { queryKeyRegistry } from '@/lib/react-query/query-keys';
import { createServiceHooks } from '@/lib/react-query/use-service-query';
import { dependencies } from '@/lib/tools/dependencies';
import type { PlanEngineService } from '@/modules/events';

const { useServiceMutation } =
  createServiceHooks<PlanEngineService>(dependencies.PLAN_ENGINE_SERVICE);

const planningQueriesToRefresh = (eventId: string) => [
  queryKeyRegistry.planning.planEngine(eventId),
  queryKeyRegistry.planning.services(eventId),
  queryKeyRegistry.planning.dependencies(eventId),
  queryKeyRegistry.planning.budget(eventId),
  queryKeyRegistry.planning.risks(eventId),
  queryKeyRegistry.events.detail(eventId),
  queryKeyRegistry.events.plannerBlueprint(eventId),
  queryKeyRegistry.events.plannerBlueprint(),
  queryKeyRegistry.events.all,
];


export function useGeneratePlanMutation() {
  return useServiceMutation(
    (
      service,
      payload: {
        eventId: string;
        data: Parameters<PlanEngineService['generate']>[1];
      },
    ) => service.generate(payload.eventId, payload.data),
    {
      invalidateQueries: (_data, variables) =>
        planningQueriesToRefresh(variables.eventId),
    },
  );
}

export function useProposePlanMutation() {
  return useServiceMutation(
    (
      service,
      payload: {
        eventId: string;
        data: { readonly brief: string };
      },
    ) => service.propose(payload.eventId, payload.data),
    {
      invalidateQueries: (_data, variables) =>
        planningQueriesToRefresh(variables.eventId),
    },
  );
}

export function useContinuePlanAgentMutation() {
  return useServiceMutation(
    (
      service,
      payload: Parameters<PlanEngineService['continueAgent']>[0],
    ) => service.continueAgent(payload),
  );
}
