import { collaborationQueryKeys } from "@/features/collaboration/services/query-keys";
import { conceptQueryKeys } from "@/features/concept/services/query-keys";
import { deliveryPackagesQueryKeys } from "@/features/delivery-packages/services/query-keys";
import { eventCatalogQueryKeys } from "@/features/event-catalog/services/query-keys";
import { eventWorkspaceQueryKeys } from "@/features/event-workspace/services/query-keys";
import { riskManagementQueryKeys } from "@/features/risk-management/services/query-keys";
import { serviceEngagementsQueryKeys } from "@/features/service-engagements/services/query-keys";
import { createServiceHooks } from "@/infrastructure/query/use-service-query";
import { dependencies } from "@/infrastructure/services/dependencies";
import type {
  CommercialLedgerEntryType,
  CoordinationDependencySuggestion,
  DependencyHandoffInput,
  ReviewDependencyInput,
  CreateDeliveryPackageInput,
  DeliveryPackageStatus,
  DeliveryPackageTemplateContents,
  DeliveryStrategy,
  PackageBudgetTreatment,
  PackageDependencyStatus,
  PackageDependencyType,
  PackageHealth,
  PackageScheduleWindow,
  PackageTeamRole,
} from "@eventorch/api/contracts/coordination-commercial";
import type { DeliveryPackagesPlanningService } from "../services/planning-service";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<DeliveryPackagesPlanningService>(
    dependencies.PLANNING_DELIVERY_PACKAGES,
  );

/** Loads ADR-020's event-level package and commercial workspace. */
export function useCoordinationCommercialWorkspace(
  eventId?: string,
  enabled = Boolean(eventId),
) {
  return useServiceQuery(
    deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
      eventId ?? "none",
    ),
    (service) => service.getCoordinationCommercialWorkspace(eventId!),
    {
      enabled: enabled && Boolean(eventId),
      staleTime: 0,
      refetchOnWindowFocus: true,
      retry: false,
    },
  );
}

/** Loads one package route without reading every package and ledger row. */
export function useCoordinationCommercialPackageWorkspace(
  eventId?: string,
  packageId?: string,
  enabled = Boolean(eventId && packageId),
) {
  return useServiceQuery(
    deliveryPackagesQueryKeys.planning.coordinationCommercialPackageWorkspace(
      eventId ?? "none",
      packageId ?? "none",
    ),
    (service) =>
      service.getCoordinationCommercialPackageWorkspace(eventId!, packageId!),
    {
      enabled: enabled && Boolean(eventId && packageId),
      staleTime: 10_000,
      retry: false,
    },
  );
}

/** Creates a package and refreshes the single canonical Coordination read model. */
export function useCreateDeliveryPackageMutation(eventId?: string) {
  return useServiceMutation(
    (service, input: CreateDeliveryPackageInput) =>
      service.createDeliveryPackage(eventId!, input),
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

/** Adds only missing child records to a package created by an older template. */
export function useApplyDeliveryPackageTemplateMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly contents: DeliveryPackageTemplateContents;
      },
    ) =>
      service.applyDeliveryPackageTemplateContents(
        eventId!,
        input.packageId,
        input.contents,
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

/** Adds one event-team member to an explicit package responsibility. */
export function useAddPackageTeamMemberMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly teamMemberId: string;
        readonly role: PackageTeamRole;
        readonly responsibility: string;
      },
    ) =>
      service.addPackageTeamMember(eventId!, input.packageId, {
        teamMemberId: input.teamMemberId,
        role: input.role,
        responsibility: input.responsibility,
      }),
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
              collaborationQueryKeys.collaboration.activity(eventId),
            ]
          : [],
    },
  );
}

/** Advances package lifecycle after backend invariants pass. */
export function useTransitionDeliveryPackageMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly status: DeliveryPackageStatus;
        readonly note?: string;
      },
    ) =>
      service.transitionDeliveryPackage(
        eventId!,
        input.packageId,
        input.status,
        input.note,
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
              collaborationQueryKeys.collaboration.activity(eventId),
              collaborationQueryKeys.collaboration.myWork(eventId),
              collaborationQueryKeys.collaboration.myWorkOrg(),
            ]
          : [],
    },
  );
}

/** Cancels package work but keeps its records available for audit and restoration. */
export function useCancelDeliveryPackageMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly reason: string;
      },
    ) => service.cancelDeliveryPackage(eventId!, input.packageId, input.reason),
    {
      invalidateQueries: () =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              collaborationQueryKeys.collaboration.activity(eventId),
              collaborationQueryKeys.collaboration.myWork(eventId),
              collaborationQueryKeys.collaboration.myWorkOrg(),
            ]
          : [],
    },
  );
}

/** Deletes an unused draft and refreshes every Coordination projection. */
export function useDeleteDeliveryPackageMutation(eventId?: string) {
  return useServiceMutation(
    (service, packageId: string) =>
      service.deleteDeliveryPackage(eventId!, packageId),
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
              collaborationQueryKeys.collaboration.activity(eventId),
              collaborationQueryKeys.collaboration.myWork(eventId),
              collaborationQueryKeys.collaboration.myWorkOrg(),
            ]
          : [],
    },
  );
}

/** Updates package health without moving its business lifecycle. */
export function useSetDeliveryPackageHealthMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly health: PackageHealth;
        readonly reason: string | null;
      },
    ) =>
      service.setDeliveryPackageHealth(
        eventId!,
        input.packageId,
        input.health,
        input.reason,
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

/** Updates the package's delivery and funding setup decisions. */
export function useUpdateDeliveryPackageSetupMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly deliveryStrategy: DeliveryStrategy;
        readonly budgetTreatment: PackageBudgetTreatment;
      },
    ) => service.updateDeliveryPackageSetup(eventId!, input.packageId, input),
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

/** Updates package preparation dates; event coverage is derived from services. */
export function useScheduleDeliveryPackageMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly targetStartDate?: string;
        readonly targetEndDate?: string;
      },
    ) => service.scheduleDeliveryPackage(eventId!, input.packageId, input),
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

/** Creates one package graph edge and refreshes timeline/blocker projections. */
export function useReviewDependencyMutation(eventId: string) {
  return useServiceMutation(
    (service, input: ReviewDependencyInput) =>
      service.reviewDependency(eventId, input),
    {
      invalidateQueries: () => [
        deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
          eventId,
        ),
      ],
    },
  );
}

export function useCreatePackageDependencyMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly predecessorPackageId: string;
        readonly handoff?: DependencyHandoffInput;
        readonly successorPackageId: string;
        readonly dependencyType?: PackageDependencyType;
        readonly lagDays?: number;
        readonly blocking?: boolean;
        readonly criticality?: string;
        readonly reason: string;
        readonly ownerPackageMemberId?: string;
      },
    ) => service.createPackageDependency(eventId!, input),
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

export function useCreateServiceDependencyMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly predecessorServiceId: string;
        readonly handoff?: DependencyHandoffInput;
        readonly successorServiceId: string;
        readonly blocking?: boolean;
        readonly reason: string;
      },
    ) => service.createServiceDependency(eventId!, input),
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

export function useGenerateCoordinationDependencySuggestionsMutation(
  eventId?: string,
) {
  return useServiceMutation(
    (service) => service.generateCoordinationDependencySuggestions(eventId!),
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

export function useGetCoordinationDependencySuggestionsMutation(
  eventId?: string,
) {
  return useServiceMutation(
    (service) => service.getCoordinationDependencySuggestions(eventId!),
    { invalidateQueries: () => [] },
  );
}

export function useApplyCoordinationDependencySuggestionsMutation(
  eventId?: string,
) {
  return useServiceMutation(
    (
      service,
      suggestions: readonly Pick<
        CoordinationDependencySuggestion,
        "kind" | "predecessorId" | "successorId" | "blocking" | "reason"
      >[],
    ) => service.applyCoordinationDependencySuggestions(eventId!, suggestions),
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

export function useSetCoordinationDependencySetupStatusMutation(
  eventId?: string,
) {
  return useServiceMutation(
    (service, status: "DEFERRED" | "IN_PROGRESS" | "COMPLETED") =>
      service.setCoordinationDependencySetupStatus(eventId!, status),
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

export function useSetServiceDependencyStatusMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly dependencyId: string;
        readonly status: "ACTIVE" | "SATISFIED" | "WAIVED";
      },
    ) =>
      service.setServiceDependencyStatus(
        eventId!,
        input.dependencyId,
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

/** Reassigns dependency follow-through within its enabling package. */
export function useAssignPackageDependencyOwnerMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly dependencyId: string;
        readonly ownerPackageMemberId: string;
      },
    ) =>
      service.assignPackageDependencyOwner(
        eventId!,
        input.packageId,
        input.dependencyId,
        input.ownerPackageMemberId,
      ),
    {
      invalidateQueries: (_data, input) =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              deliveryPackagesQueryKeys.planning.coordinationCommercialPackageWorkspace(
                eventId,
                input.packageId,
              ),
            ]
          : [],
    },
  );
}

/** Opens a package decision with a named coordinator and deadline. */
export function useCreatePackageDecisionMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly title: string;
        readonly context?: string;
        readonly ownerPackageMemberId: string;
        readonly dueDate: string;
      },
    ) => service.createPackageDecision(eventId!, input.packageId, input),
    {
      invalidateQueries: (_data, input) =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              eventWorkspaceQueryKeys.events.stageReadiness(
                eventId,
                "COORDINATION",
              ),
              deliveryPackagesQueryKeys.planning.coordinationCommercialPackageWorkspace(
                eventId,
                input.packageId,
              ),
            ]
          : [],
    },
  );
}

/** Reassigns one unresolved package decision. */
export function useAssignPackageDecisionOwnerMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly decisionId: string;
        readonly ownerPackageMemberId: string;
      },
    ) =>
      service.assignPackageDecisionOwner(
        eventId!,
        input.packageId,
        input.decisionId,
        input.ownerPackageMemberId,
      ),
    {
      invalidateQueries: (_data, input) =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              eventWorkspaceQueryKeys.events.stageReadiness(
                eventId,
                "COORDINATION",
              ),
              deliveryPackagesQueryKeys.planning.coordinationCommercialPackageWorkspace(
                eventId,
                input.packageId,
              ),
            ]
          : [],
    },
  );
}

/** Records the outcome of one open package decision. */
export function useResolvePackageDecisionMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly decisionId: string;
        readonly action: "decide" | "waive";
        readonly resolution: string;
      },
    ) =>
      service.resolvePackageDecision(
        eventId!,
        input.packageId,
        input.decisionId,
        input.action,
        input.resolution,
      ),
    {
      invalidateQueries: (_data, input) =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              eventWorkspaceQueryKeys.events.stageReadiness(
                eventId,
                "COORDINATION",
              ),
              deliveryPackagesQueryKeys.planning.coordinationCommercialPackageWorkspace(
                eventId,
                input.packageId,
              ),
            ]
          : [],
    },
  );
}

/** Changes graph edge status without deleting planning history. */
export function useSetPackageDependencyStatusMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly dependencyId: string;
        readonly status: PackageDependencyStatus;
        readonly fulfillmentNote?: string;
        readonly packageIds?: readonly string[];
      },
    ) =>
      service.setPackageDependencyStatus(
        eventId!,
        input.dependencyId,
        input.status,
        input.fulfillmentNote,
      ),
    {
      invalidateQueries: (_data, input) => {
        if (!eventId) return [];
        return [
          deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
            eventId,
          ),
          ...(input.packageIds ?? []).map((packageId) =>
            deliveryPackagesQueryKeys.planning.coordinationCommercialPackageWorkspace(
              eventId,
              packageId,
            ),
          ),
        ];
      },
    },
  );
}

/** Reserves a funding source against the package. */
export function useAllocateDeliveryPackageMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly label: string;
        readonly fundingTreatment: PackageBudgetTreatment;
        readonly amount: number;
        readonly notes?: string;
      },
    ) => service.allocateDeliveryPackage(eventId!, input.packageId, input),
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

/** Revises a planned package budget purpose and refreshes all projections. */
export function useReviseDeliveryPackageAllocationMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly allocationId: string;
        readonly label: string;
        readonly fundingTreatment: PackageBudgetTreatment;
        readonly amount: number;
        readonly notes?: string;
        readonly reason: string;
      },
    ) =>
      service.reviseDeliveryPackageAllocation(
        eventId!,
        input.packageId,
        input.allocationId,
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

/** Appends an immutable estimate, quote, commitment, invoice, or payment fact. */
export function useAppendPackageLedgerEntryMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly packageAllocationId?: string;
        readonly serviceEngagementId?: string;
        readonly parentEntryId?: string;
        readonly entryType: CommercialLedgerEntryType;
        readonly status?: "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "POSTED";
        readonly amount: number;
        readonly reference?: string;
        readonly description?: string;
        readonly effectiveDate?: string;
      },
    ) => service.appendPackageLedgerEntry(eventId!, input.packageId, input),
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

/** Defines one accepted-output deliverable beneath a package. */
export function useCreatePackageDeliverableMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        // Links this output to the provider engagement it belongs to; omitted
        // for package-level internal deliverables (see the service wrapper).
        readonly serviceEngagementId?: string;
        readonly name: string;
        readonly description?: string;
        readonly acceptanceCriteria: string;
        readonly ownerPackageMemberId: string;
        readonly dueDate?: string;
        // Slice 2 timing + deemed-acceptance config (backend supplies defaults
        // when omitted: PRE_EVENT, enabled, 5 days).
        readonly timingProfile?: PackageScheduleWindow;
        readonly deemedAcceptanceEnabled?: boolean;
        readonly deemedAcceptanceDays?: number;
      },
    ) => service.createPackageDeliverable(eventId!, input.packageId, input),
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

/** Corrects an unfinished deliverable's definition without changing its status. */
export function useUpdatePackageDeliverableMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly deliverableId: string;
        readonly serviceEngagementId?: string;
        readonly name: string;
        readonly description?: string;
        readonly acceptanceCriteria: string;
        readonly ownerPackageMemberId: string;
        readonly dueDate?: string;
        readonly timingProfile: PackageScheduleWindow;
        readonly deemedAcceptanceEnabled: boolean;
        readonly deemedAcceptanceDays: number;
      },
    ) =>
      service.updatePackageDeliverable(
        eventId!,
        input.packageId,
        input.deliverableId,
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

/** Removes an unstarted package or service deliverable. */
export function useRemovePackageDeliverableMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: { readonly packageId: string; readonly deliverableId: string },
    ) =>
      service.removePackageDeliverable(
        eventId!,
        input.packageId,
        input.deliverableId,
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

/** Reassigns preparation of one unfinished accepted output. */
export function useAssignPackageDeliverableOwnerMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly deliverableId: string;
        readonly ownerPackageMemberId: string;
      },
    ) =>
      service.assignPackageDeliverableOwner(
        eventId!,
        input.packageId,
        input.deliverableId,
        input.ownerPackageMemberId,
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

/** Accepts one package deliverable against its stated acceptance criteria. */
export function useAcceptPackageDeliverableMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: { readonly packageId: string; readonly deliverableId: string },
    ) =>
      service.acceptPackageDeliverable(
        eventId!,
        input.packageId,
        input.deliverableId,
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

/** Records a deliverable as handed over for review (starts the deemed clock). */
export function useSubmitPackageDeliverableMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: { readonly packageId: string; readonly deliverableId: string },
    ) =>
      service.submitPackageDeliverable(
        eventId!,
        input.packageId,
        input.deliverableId,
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

/** Starts or resumes preparation by the deliverable's assigned owner. */
export function useStartPackageDeliverableMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: { readonly packageId: string; readonly deliverableId: string },
    ) =>
      service.startPackageDeliverable(
        eventId!,
        input.packageId,
        input.deliverableId,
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

/** Sends a submitted deliverable back for rework with a required reason. */
export function useRequestPackageDeliverableChangesMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly deliverableId: string;
        readonly reason: string;
      },
    ) =>
      service.requestPackageDeliverableChanges(
        eventId!,
        input.packageId,
        input.deliverableId,
        input.reason,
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

/** Waives a no-longer-required deliverable with a required reason. */
export function useWaivePackageDeliverableMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly deliverableId: string;
        readonly reason: string;
      },
    ) =>
      service.wavePackageDeliverable(
        eventId!,
        input.packageId,
        input.deliverableId,
        input.reason,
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

/** Creates a task whose assignee is an active executing package-team member. */
export function useCreatePackageTaskMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly title: string;
        readonly description?: string;
        readonly priority?: string;
        readonly assignedPackageMemberId?: string;
        readonly dueDate?: string;
      },
    ) => service.createPackageTask(eventId!, input.packageId, input),
    {
      invalidateQueries: () =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              collaborationQueryKeys.collaboration.tasks(
                eventId,
                "COORDINATION",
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

/** Freezes Coordination and enters Control through the governed handover. */
export function useCoordinationControlHandoverMutation(eventId?: string) {
  return useServiceMutation(
    (service) => service.handoverCoordination(eventId!),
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
              eventWorkspaceQueryKeys.events.detail(eventId),
              eventCatalogQueryKeys.events.plannerBlueprint(eventId),
              eventCatalogQueryKeys.events.all,
            ]
          : [],
    },
  );
}

export function useCoordinationProposalStatus(planId?: string) {
  return useServiceQuery(
    deliveryPackagesQueryKeys.corporate.coordinationProposalStatus(
      planId ?? "none",
    ),
    (service) => service.getCoordinationProposalStatus(planId!),
    { staleTime: 15_000, enabled: !!planId },
  );
}

export function useProposeCoordinationPlanMutation(eventId?: string) {
  return useServiceMutation(
    (service, planId: string) => service.proposeCoordinationPlan(planId),
    {
      invalidateQueries: (_, planId) =>
        [
          deliveryPackagesQueryKeys.corporate.coordinationProposalStatus(
            planId,
          ),
          deliveryPackagesQueryKeys.corporate.coordinationProposal(planId),
          eventId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              )
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useCommitCoordinationPlanMutation(eventId?: string) {
  return useServiceMutation(
    (service, planId: string) => service.commitCoordinationPlan(planId),
    {
      invalidateQueries: (_, planId) =>
        [
          deliveryPackagesQueryKeys.corporate.coordinationProposalStatus(
            planId,
          ),
          deliveryPackagesQueryKeys.corporate.coordinationProposal(planId),
          conceptQueryKeys.corporate.generatedPlan(planId),
          serviceEngagementsQueryKeys.corporate.capabilities(planId),
          serviceEngagementsQueryKeys.corporate.services(planId),
          serviceEngagementsQueryKeys.corporate.dependencies(planId),
          riskManagementQueryKeys.corporate.risks(planId),
          conceptQueryKeys.corporate.readiness(planId),
          eventWorkspaceQueryKeys.corporate.dashboardSnapshotByPlan(planId),
          eventId
            ? eventWorkspaceQueryKeys.corporate.dashboardSnapshotByEvent(
                eventId,
              )
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

/** Shared read model for master plan, timeline and the dependency editor. */
export function useCoordinationDependencyReview(
  eventId?: string,
  enabled = Boolean(eventId),
) {
  return useServiceQuery(
    deliveryPackagesQueryKeys.planning.dependencyReview(eventId ?? ""),
    (service) => service.getCoordinationDependencySuggestions(eventId!),
    {
      enabled: Boolean(eventId) && enabled,
      staleTime: 0,
      refetchOnWindowFocus: true,
    },
  );
}
