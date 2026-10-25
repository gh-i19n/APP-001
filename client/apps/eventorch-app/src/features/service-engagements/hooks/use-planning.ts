import { deliveryPackagesQueryKeys } from "@/features/delivery-packages/services/query-keys";
import { eventWorkspaceQueryKeys } from "@/features/event-workspace/services/query-keys";
import { procurementQueryKeys } from "@/features/procurement/services/query-keys";
import { serviceEngagementsQueryKeys } from "@/features/service-engagements/services/query-keys";
import { createServiceHooks } from "@/infrastructure/query/use-service-query";
import { dependencies } from "@/infrastructure/services/dependencies";
import type {
  PackageScheduleWindow,
  ServiceDeliverableInput,
  ServiceEngagementStatus,
  ServiceSourcingRoute,
} from "@eventorch/api/contracts/coordination-commercial";
import type {
  EventCapability,
  ServiceTiming,
} from "@eventorch/api/contracts/corporate-planning";
import type { ServiceEngagementsPlanningService } from "../services/planning-service";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<ServiceEngagementsPlanningService>(
    dependencies.PLANNING_SERVICE_ENGAGEMENTS,
  );

/** Adds a provider engagement to an external-capable package. */
export function useCreatePackageEngagementMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly name: string;
        readonly brief: string;
        readonly sourcingRoute: ServiceSourcingRoute;
        readonly completionCheck?: string;
        readonly estimatedAmount: number;
        readonly coordinatorPackageMemberId: string;
        readonly targetDeliveryDate?: string;
        readonly scheduleWindow?: PackageScheduleWindow;
        readonly deliverables?: readonly ServiceDeliverableInput[];
      },
    ) => service.createPackageEngagement(eventId!, input.packageId, input),
    {
      invalidateQueries: () =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              eventWorkspaceQueryKeys.events.stageReadiness(
                eventId,
                "COORDINATION",
              ),
            ]
          : [],
    },
  );
}

/** Corrects an existing provider service's detail without moving its lifecycle. */
export function useUpdatePackageEngagementMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly engagementId: string;
        readonly name: string;
        readonly brief: string;
        readonly sourcingRoute?: ServiceSourcingRoute;
        readonly completionCheck?: string;
        readonly estimatedAmount: number;
        readonly coordinatorPackageMemberId: string;
        readonly targetDeliveryDate?: string;
        readonly scheduleWindow?: PackageScheduleWindow;
        readonly deliverables?: readonly ServiceDeliverableInput[];
      },
    ) =>
      service.updatePackageEngagement(
        eventId!,
        input.packageId,
        input.engagementId,
        input,
      ),
    {
      invalidateQueries: () =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              eventWorkspaceQueryKeys.events.stageReadiness(
                eventId,
                "COORDINATION",
              ),
            ]
          : [],
    },
  );
}

/** Assigns provider coordination without resubmitting unrelated service fields. */
export function useAssignPackageEngagementCoordinatorMutation(
  eventId?: string,
) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly engagementId: string;
        readonly coordinatorPackageMemberId: string;
      },
    ) =>
      service.assignPackageEngagementCoordinator(
        eventId!,
        input.packageId,
        input.engagementId,
        input.coordinatorPackageMemberId,
      ),
    {
      invalidateQueries: () =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              eventWorkspaceQueryKeys.events.stageReadiness(
                eventId,
                "COORDINATION",
              ),
            ]
          : [],
    },
  );
}

/** Moves sourcing and provider delivery through its dedicated lifecycle. */
export function useTransitionPackageEngagementMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly engagementId: string;
        readonly status: ServiceEngagementStatus;
      },
    ) =>
      service.transitionPackageEngagement(
        eventId!,
        input.packageId,
        input.engagementId,
        input.status,
      ),
    {
      invalidateQueries: () =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
            ]
          : [],
    },
  );
}

export function useChoosePackageEngagementRouteMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly engagementId: string;
        readonly route: ServiceSourcingRoute;
      },
    ) =>
      service.choosePackageEngagementRoute(
        eventId!,
        input.packageId,
        input.engagementId,
        input.route,
      ),
    {
      invalidateQueries: () =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
            ]
          : [],
    },
  );
}

export function useConfirmPackageEngagementArrangementMutation(
  eventId?: string,
) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly engagementId: string;
        readonly reference: string;
      },
    ) =>
      service.confirmPackageEngagementArrangement(
        eventId!,
        input.packageId,
        input.engagementId,
        input.reference,
      ),
    {
      invalidateQueries: () =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
            ]
          : [],
    },
  );
}

/** Accepts a delivered provider service with a service-level completion check. */
export function useAcceptPackageServiceCompletionMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly engagementId: string;
        readonly completionNote: string;
      },
    ) =>
      service.acceptPackageServiceCompletion(
        eventId!,
        input.packageId,
        input.engagementId,
        input.completionNote,
      ),
    {
      invalidateQueries: () =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
            ]
          : [],
    },
  );
}

/** Cancels a provider need and refreshes procurement-facing package data. */
export function useCancelPackageEngagementMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly engagementId: string;
        readonly reason: string;
      },
    ) =>
      service.cancelPackageEngagement(
        eventId!,
        input.packageId,
        input.engagementId,
        input.reason,
      ),
    {
      invalidateQueries: () =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              procurementQueryKeys.planning.procurement(eventId),
            ]
          : [],
    },
  );
}

export function useDeleteServiceMutation(eventId?: string, planId?: string) {
  return useServiceMutation(
    (service, serviceId: string) => service.deleteService(planId!, serviceId),
    {
      invalidateQueries: () =>
        [
          eventId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              )
            : null,
          planId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByPlan(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useDuplicateServiceMutation(eventId?: string, planId?: string) {
  return useServiceMutation(
    (service, serviceId: string) =>
      service.duplicateService(planId!, serviceId),
    {
      invalidateQueries: () =>
        [
          eventId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              )
            : null,
          planId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByPlan(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useUpdateServiceTimingMutation(
  eventId?: string,
  planId?: string,
) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly serviceRequirementId: string;
        readonly timing: ServiceTiming;
      },
    ) =>
      service.updateServiceRequirementTiming(
        input.serviceRequirementId,
        input.timing,
      ),
    {
      invalidateQueries: () =>
        [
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
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useUpdateServiceRequirementMutation(
  eventId?: string,
  planId?: string,
) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly serviceRequirementId: string;
        readonly fields: Record<string, unknown>;
      },
    ) =>
      service.updateServiceRequirement(
        input.serviceRequirementId,
        input.fields,
      ),
    {
      invalidateQueries: () =>
        [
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
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useCreateServiceRequirementMutation(
  planId?: string,
  eventId?: string,
) {
  return useServiceMutation(
    (service, input: Parameters<typeof service.createServiceRequirement>[1]) =>
      service.createServiceRequirement(planId!, input),
    {
      invalidateQueries: () =>
        [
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
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useAddPlanningDependencyMutation(
  eventId?: string,
  planId?: string,
) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly eventId: string;
        readonly data: {
          readonly upstreamServiceId: string;
          readonly downstreamServiceId: string;
          readonly dependencyType: "FS" | "SS" | "FF" | "SF";
          readonly isBlocking: boolean;
          readonly lagDays: number;
          readonly critical: boolean;
          readonly reason: string;
        };
      },
    ) => service.addPlanningDependency(input),
    {
      invalidateQueries: (_, input) =>
        [
          eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
            input.eventId,
          ),
          planId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId
            ? serviceEngagementsQueryKeys.corporate.dependencies(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useRemovePlanningDependencyMutation(
  eventId?: string,
  planId?: string,
) {
  return useServiceMutation(
    (
      service,
      input: { readonly eventId: string; readonly dependencyId: string },
    ) => service.removePlanningDependency(input),
    {
      invalidateQueries: (_, input) =>
        [
          eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
            input.eventId,
          ),
          planId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId
            ? serviceEngagementsQueryKeys.corporate.dependencies(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useCapabilityCatalog(
  planId?: string,
  capability?: EventCapability,
) {
  return useServiceQuery(
    serviceEngagementsQueryKeys.corporate.capabilityCatalog(
      planId ?? "none",
      capability ?? "none",
    ),
    (service) => service.getCapabilityCatalog(planId!, capability!),
    { staleTime: 60_000, enabled: !!planId && !!capability },
  );
}

export function useCapabilityCatalogList(planId?: string) {
  return useServiceQuery(
    serviceEngagementsQueryKeys.corporate.capabilityCatalogList(
      planId ?? "none",
    ),
    (service) => service.getCapabilityCatalogList(planId!),
    { staleTime: 60_000, enabled: !!planId },
  );
}

export function useAddCatalogServiceMutation(
  planId?: string,
  capability?: EventCapability,
  eventId?: string,
) {
  return useServiceMutation(
    (service, serviceSlug: string) =>
      service.addCatalogService(planId!, capability!, serviceSlug),
    {
      invalidateQueries: () =>
        [
          eventId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              )
            : null,
          planId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId && capability
            ? serviceEngagementsQueryKeys.corporate.capabilityCatalog(
                planId,
                capability,
              )
            : null,
          planId
            ? serviceEngagementsQueryKeys.corporate.capabilityCatalogList(
                planId,
              )
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useRemoveCatalogServiceMutation(
  planId?: string,
  capability?: EventCapability,
  eventId?: string,
) {
  return useServiceMutation(
    (service, serviceSlug: string) =>
      service.removeCatalogService(planId!, capability!, serviceSlug),
    {
      invalidateQueries: () =>
        [
          eventId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              )
            : null,
          planId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId && capability
            ? serviceEngagementsQueryKeys.corporate.capabilityCatalog(
                planId,
                capability,
              )
            : null,
          planId
            ? serviceEngagementsQueryKeys.corporate.capabilityCatalogList(
                planId,
              )
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}
