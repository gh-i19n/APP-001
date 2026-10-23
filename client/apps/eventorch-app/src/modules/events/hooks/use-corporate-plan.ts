import { useRef } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { queryKeyRegistry } from "@/lib/react-query/query-keys";
import { createServiceHooks } from "@/lib/react-query/use-service-query";
import { dependencies } from "@/lib/tools/dependencies";
import type { CorporateEventPlanService } from "../services/corporate-event-plan.service";
import type {
  EventCapability,
  BriefIdentityChoice,
  AudienceDto,
  ServiceTiming,
  ObjectiveDto,
} from "../types/corporate-planning";
import type {
  CreateDeliveryPackageInput,
  DeliveryPackageTemplateContents,
  CommercialLedgerEntryType,
  DeliveryPackageStatus,
  DeliveryStrategy,
  PackageTeamRole,
  PackageBudgetTreatment,
  PackageDependencyStatus,
  PackageDependencyType,
  PackageHealth,
  PackageScheduleWindow,
  ServiceEngagementStatus,
  ServiceSourcingRoute,
  ServiceDeliverableInput,
  CoordinationDependencySuggestion,
} from "../types/coordination-commercial";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<CorporateEventPlanService>(
    dependencies.CORPORATE_EVENT_PLAN_SERVICE,
  );

/** Loads ADR-020's event-level package and commercial workspace. */
export function useCoordinationCommercialWorkspace(
  eventId?: string,
  enabled = Boolean(eventId),
) {
  return useServiceQuery(
    queryKeyRegistry.planning.coordinationCommercialWorkspace(
      eventId ?? "none",
    ),
    (service) => service.getCoordinationCommercialWorkspace(eventId!),
    { enabled: enabled && Boolean(eventId), staleTime: 10_000, retry: false },
  );
}

/** Loads one package route without reading every package and ledger row. */
export function useCoordinationCommercialPackageWorkspace(
  eventId?: string,
  packageId?: string,
  enabled = Boolean(eventId && packageId),
) {
  return useServiceQuery(
    queryKeyRegistry.planning.coordinationCommercialPackageWorkspace(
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

/** Loads the package-centred RFP workspace without reading the legacy service graph. */
export function useProcurementWorkspace(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.planning.procurement(eventId ?? ""),
    (service) => service.getProcurementWorkspace(eventId!),
    { enabled: Boolean(eventId) },
  );
}

/** Prepares one RFP draft beneath a package service need. */
export function useCreateProcurementRfpMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly engagementId: string;
        readonly title: string;
        readonly scope: string;
        readonly evaluationCriteria: string;
        readonly responseDeadline?: string;
      },
    ) =>
      service.createProcurementRfp(
        eventId!,
        input.packageId,
        input.engagementId,
        input,
      ),
    {
      invalidateQueries: () =>
        eventId ? [queryKeyRegistry.planning.procurement(eventId)] : [],
    },
  );
}

/** Revises a private RFP draft before it is issued to suppliers. */
export function useUpdateProcurementRfpMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly rfpId: string;
        readonly title: string;
        readonly scope: string;
        readonly evaluationCriteria: string;
        readonly responseDeadline?: string;
      },
    ) => service.updateProcurementRfp(eventId!, input.rfpId, input),
    {
      invalidateQueries: () =>
        eventId ? [queryKeyRegistry.planning.procurement(eventId)] : [],
    },
  );
}

/** Adds a provider-directory company to an RFP shortlist. */
export function useShortlistRfpVendorMutation(eventId?: string) {
  return useServiceMutation(
    (service, input: { readonly rfpId: string; readonly providerId: string }) =>
      service.shortlistRfpVendor(eventId!, input.rfpId, input.providerId),
    {
      invalidateQueries: () =>
        eventId ? [queryKeyRegistry.planning.procurement(eventId)] : [],
    },
  );
}

/** Removes an uninvited supplier from one RFP shortlist. */
export function useRemoveShortlistedRfpVendorMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: { readonly rfpId: string; readonly candidateId: string },
    ) =>
      service.removeShortlistedRfpVendor(
        eventId!,
        input.rfpId,
        input.candidateId,
      ),
    {
      invalidateQueries: () =>
        eventId ? [queryKeyRegistry.planning.procurement(eventId)] : [],
    },
  );
}

/** Extends the response window for an RFP that has not received a proposal. */
export function useExtendProcurementRfpDeadlineMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: { readonly rfpId: string; readonly responseDeadline: string },
    ) =>
      service.extendProcurementRfpDeadline(
        eventId!,
        input.rfpId,
        input.responseDeadline,
      ),
    {
      invalidateQueries: () =>
        eventId ? [queryKeyRegistry.planning.procurement(eventId)] : [],
    },
  );
}

/** Opens a prepared RFP so planners can invite suppliers individually. */
export function useIssueProcurementRfpMutation(eventId?: string) {
  return useServiceMutation(
    (service, rfpId: string) => service.issueProcurementRfp(eventId!, rfpId),
    {
      invalidateQueries: () =>
        eventId ? [queryKeyRegistry.planning.procurement(eventId)] : [],
    },
  );
}

/** Sends an issued RFP to one shortlisted supplier by email. */
export function useInviteRfpCandidateMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly rfpId: string;
        readonly candidateId: string;
        readonly recipientEmail: string;
      },
    ) => service.inviteRfpCandidate(
      eventId!, input.rfpId, input.candidateId, input.recipientEmail,
    ),
    {
      invalidateQueries: () =>
        eventId ? [queryKeyRegistry.planning.procurement(eventId)] : [],
    },
  );
}

/** Revokes one supplier's quote-request link. */
export function useRevokeRfpCandidateInvitationMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: { readonly rfpId: string; readonly candidateId: string },
    ) => service.revokeRfpCandidateInvitation(
      eventId!, input.rfpId, input.candidateId,
    ),
    {
      invalidateQueries: () =>
        eventId ? [queryKeyRegistry.planning.procurement(eventId)] : [],
    },
  );
}

/** Records a vendor proposal received for an issued RFP. */
export function useRecordRfpProposalMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly rfpId: string;
        readonly candidateId: string;
        readonly amount: number;
        readonly currency: string;
        readonly deliverySummary: string;
        readonly terms?: string;
        readonly validUntil?: string;
      },
    ) =>
      service.recordRfpProposal(
        eventId!,
        input.rfpId,
        input.candidateId,
        input,
      ),
    {
      invalidateQueries: () =>
        eventId ? [queryKeyRegistry.planning.procurement(eventId)] : [],
    },
  );
}

/** Marks one vendor proposal as the planner's recommendation. */
export function useRecommendRfpProposalMutation(eventId?: string) {
  return useServiceMutation(
    (service, input: { readonly rfpId: string; readonly proposalId: string }) =>
      service.recommendRfpProposal(eventId!, input.rfpId, input.proposalId),
    {
      invalidateQueries: () =>
        eventId ? [queryKeyRegistry.planning.procurement(eventId)] : [],
    },
  );
}

/** Awards the recommended proposal and refreshes procurement and package views. */
export function useAwardRfpProposalMutation(eventId?: string) {
  return useServiceMutation(
    (service, input: { readonly rfpId: string; readonly proposalId: string }) =>
      service.awardRfpProposal(eventId!, input.rfpId, input.proposalId),
    {
      invalidateQueries: () =>
        eventId
          ? [
              queryKeyRegistry.planning.procurement(eventId),
              queryKeyRegistry.planning.coordinationCommercialWorkspace(
                eventId,
              ),
            ]
          : [],
    },
  );
}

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
              queryKeyRegistry.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              queryKeyRegistry.planning.commercialGuardrail(eventId),
              queryKeyRegistry.events.stageReadiness(eventId, "CONCEPT"),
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
              queryKeyRegistry.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              queryKeyRegistry.planning.commercialGuardrail(eventId),
              queryKeyRegistry.events.stageReadiness(eventId, "CONCEPT"),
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
              queryKeyRegistry.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              queryKeyRegistry.planning.commercialGuardrail(eventId),
              queryKeyRegistry.events.stageReadiness(eventId, "CONCEPT"),
            ]
          : [],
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
              queryKeyRegistry.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              queryKeyRegistry.events.stageReadiness(eventId, "COORDINATION"),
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
              queryKeyRegistry.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              queryKeyRegistry.events.stageReadiness(eventId, "COORDINATION"),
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
              queryKeyRegistry.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              queryKeyRegistry.events.stageReadiness(eventId, "COORDINATION"),
              queryKeyRegistry.collaboration.activity(eventId),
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
              queryKeyRegistry.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              queryKeyRegistry.events.stageReadiness(eventId, "COORDINATION"),
              queryKeyRegistry.collaboration.activity(eventId),
              queryKeyRegistry.collaboration.myWork(eventId),
              queryKeyRegistry.collaboration.myWorkOrg(),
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
              queryKeyRegistry.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              queryKeyRegistry.collaboration.activity(eventId),
              queryKeyRegistry.collaboration.myWork(eventId),
              queryKeyRegistry.collaboration.myWorkOrg(),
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
              queryKeyRegistry.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              queryKeyRegistry.events.stageReadiness(eventId, "COORDINATION"),
              queryKeyRegistry.collaboration.activity(eventId),
              queryKeyRegistry.collaboration.myWork(eventId),
              queryKeyRegistry.collaboration.myWorkOrg(),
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
          : [],
    },
  );
}

/** Creates one package graph edge and refreshes timeline/blocker projections. */
export function useCreatePackageDependencyMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly predecessorPackageId: string;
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
        readonly successorServiceId: string;
      readonly blocking?: boolean;
        readonly reason: string;
      },
    ) => service.createServiceDependency(eventId!, input),
    {
      invalidateQueries: () =>
        eventId
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
          : [],
    },
  );
}

export function useGenerateCoordinationDependencySuggestionsMutation(eventId?: string) {
  return useServiceMutation(
    (service) => service.generateCoordinationDependencySuggestions(eventId!),
    {
      invalidateQueries: () => eventId
        ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)] : [],
    },
  );
}

export function useGetCoordinationDependencySuggestionsMutation(eventId?: string) {
  return useServiceMutation(
    (service) => service.getCoordinationDependencySuggestions(eventId!),
    { invalidateQueries: () => [] },
  );
}

export function useApplyCoordinationDependencySuggestionsMutation(eventId?: string) {
  return useServiceMutation(
    (service, suggestions: readonly Pick<CoordinationDependencySuggestion,
      "kind" | "predecessorId" | "successorId" | "blocking" | "reason">[]) =>
      service.applyCoordinationDependencySuggestions(eventId!, suggestions),
    {
      invalidateQueries: () => eventId
        ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)] : [],
    },
  );
}

export function useSetCoordinationDependencySetupStatusMutation(eventId?: string) {
  return useServiceMutation(
    (service, status: "DEFERRED" | "IN_PROGRESS" | "COMPLETED") =>
      service.setCoordinationDependencySetupStatus(eventId!, status),
    {
      invalidateQueries: () => eventId
        ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)] : [],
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
              queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId),
              queryKeyRegistry.planning.coordinationCommercialPackageWorkspace(eventId, input.packageId),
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
              queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId),
              queryKeyRegistry.planning.coordinationCommercialPackageWorkspace(eventId, input.packageId),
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
              queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId),
              queryKeyRegistry.planning.coordinationCommercialPackageWorkspace(eventId, input.packageId),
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
              queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId),
              queryKeyRegistry.planning.coordinationCommercialPackageWorkspace(eventId, input.packageId),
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
          queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId),
          ...(input.packageIds ?? []).map((packageId) =>
            queryKeyRegistry.planning.coordinationCommercialPackageWorkspace(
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
          : [],
    },
  );
}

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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
          : [],
    },
  );
}

export function useChoosePackageEngagementRouteMutation(eventId?: string) {
  return useServiceMutation(
    (service, input: { readonly packageId: string; readonly engagementId: string; readonly route: ServiceSourcingRoute }) =>
      service.choosePackageEngagementRoute(eventId!, input.packageId, input.engagementId, input.route),
    { invalidateQueries: () => eventId
      ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)] : [] },
  );
}

export function useConfirmPackageEngagementArrangementMutation(eventId?: string) {
  return useServiceMutation(
    (service, input: { readonly packageId: string; readonly engagementId: string; readonly reference: string }) =>
      service.confirmPackageEngagementArrangement(eventId!, input.packageId, input.engagementId, input.reference),
    { invalidateQueries: () => eventId
      ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)] : [] },
  );
}

export function useSubmitDirectBookingMutation(eventId?: string) {
  return useServiceMutation(
    (service, input: { readonly packageId: string; readonly engagementId: string; readonly providerName: string; readonly amount: number; readonly offer: File }) =>
      service.submitDirectBooking(eventId!, input.packageId, input.engagementId, input.providerName, input.amount, input.offer),
    { invalidateQueries: () => eventId
      ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId), queryKeyRegistry.planning.documents(eventId)] : [] },
  );
}

export function useDecideDirectBookingMutation(eventId?: string) {
  return useServiceMutation(
    (service, input: { readonly packageId: string; readonly engagementId: string; readonly approved: boolean; readonly reason: string }) =>
      service.decideDirectBooking(eventId!, input.packageId, input.engagementId, input.approved, input.reason),
    { invalidateQueries: () => eventId
      ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)] : [] },
  );
}

export function useConfirmDirectBookingMutation(eventId?: string) {
  return useServiceMutation(
    (service, input: { readonly packageId: string; readonly engagementId: string; readonly reference: string; readonly agreement: File }) =>
      service.confirmDirectBooking(eventId!, input.packageId, input.engagementId, input.reference, input.agreement),
    { invalidateQueries: () => eventId
      ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId), queryKeyRegistry.planning.documents(eventId)] : [] },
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
              queryKeyRegistry.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              queryKeyRegistry.planning.procurement(eventId),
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
          ? [queryKeyRegistry.planning.coordinationCommercialWorkspace(eventId)]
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
              queryKeyRegistry.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              queryKeyRegistry.collaboration.tasks(eventId, "COORDINATION"),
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
              queryKeyRegistry.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              queryKeyRegistry.events.stageReadiness(eventId, "COORDINATION"),
              queryKeyRegistry.events.detail(eventId),
              queryKeyRegistry.events.plannerBlueprint(eventId),
              queryKeyRegistry.events.all,
            ]
          : [],
    },
  );
}

export const briefAttemptKey = (eventId?: string) => ['brief-intake', eventId ?? 'none'] as const;

export function useBriefAttempt(eventId?: string) {
  const resolvedEvent = useRef<{ ref: string; id: string } | null>(null);
  return useServiceQuery(briefAttemptKey(eventId), async service => {
    const resolved = resolvedEvent.current;
    const id = resolved && resolved.ref === eventId ? resolved.id : eventId!;
    const attempt = await service.latestBriefAttempt(id);
    if (attempt && eventId) resolvedEvent.current = { ref: eventId, id: attempt.eventId };
    return attempt;
  }, {
    enabled: Boolean(eventId), retry: 2,
    refetchInterval: query => query.state.data?.active ? 2000 : false,
    refetchOnWindowFocus: true,
  });
}

export function useRetryBrief(eventId?: string) {
  return useServiceMutation((service, input: { documentId: string; key: string; identityChoice?: BriefIdentityChoice }) =>
    service.retryBrief(eventId!, input.documentId, input.key, input.identityChoice), {
      invalidateQueries: () => [briefAttemptKey(eventId)],
    });
}

export function useSubmitBriefMutation(eventId?: string) {
  return useServiceMutation((service, input: {
    eventId?: string; rawText: string; key: string; file?: File;
  }) => service.submitBrief(input.eventId ?? eventId!, input.rawText, input.key, input.file), {
    invalidateQueries: (_result, input) => [briefAttemptKey(input.eventId ?? eventId),
      queryKeyRegistry.corporate.briefVersions(input.eventId ?? eventId!), queryKeyRegistry.events.all],
  });
}

export function usePlanningDashboardSnapshotByPlan(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId ?? "none"),
    (service) => service.getDashboardSnapshotByPlan(planId!),
    { staleTime: 15_000, enabled: !!planId },
  );
}

export function usePlanningDashboardSnapshotByEvent(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId ?? "none"),
    (service) => service.getDashboardSnapshotByEvent(eventId!),
    { staleTime: 15_000, enabled: !!eventId, retry: false },
  );
}

export function useGeneratePlanMutation(eventId?: string) {
  return useServiceMutation(
    (service, planId: string) => service.generatePlan(planId),
    {
      invalidateQueries: (_, planId) =>
        [
          queryKeyRegistry.corporate.generatedPlan(planId),
          queryKeyRegistry.corporate.coordinationProposalStatus(planId),
          queryKeyRegistry.corporate.coordinationProposal(planId),
          queryKeyRegistry.corporate.capabilities(planId),
          queryKeyRegistry.corporate.services(planId),
          queryKeyRegistry.corporate.dependencies(planId),
          queryKeyRegistry.corporate.risks(planId),
          queryKeyRegistry.corporate.readiness(planId),
          queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId),
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useCoordinationProposalStatus(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.coordinationProposalStatus(planId ?? "none"),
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
          queryKeyRegistry.corporate.coordinationProposalStatus(planId),
          queryKeyRegistry.corporate.coordinationProposal(planId),
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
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
          queryKeyRegistry.corporate.coordinationProposalStatus(planId),
          queryKeyRegistry.corporate.coordinationProposal(planId),
          queryKeyRegistry.corporate.generatedPlan(planId),
          queryKeyRegistry.corporate.capabilities(planId),
          queryKeyRegistry.corporate.services(planId),
          queryKeyRegistry.corporate.dependencies(planId),
          queryKeyRegistry.corporate.risks(planId),
          queryKeyRegistry.corporate.readiness(planId),
          queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId),
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useFieldMetadata(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.fieldMetadata(eventId ?? "none"),
    (service) => service.getFieldMetadata(eventId!),
    { enabled: !!eventId, staleTime: 15_000 },
  );
}

export function useBriefVersions(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.briefVersions(eventId ?? "none"),
    (service) => service.listBriefVersions(eventId!),
    { enabled: !!eventId, staleTime: 15_000 },
  );
}

export function useBriefUnderstanding(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.briefUnderstanding(planId ?? "none"),
    (service) => service.getBriefUnderstanding(planId!),
    { staleTime: 15_000, enabled: !!planId },
  );
}

export function useConfirmUnderstandingChapterMutation(
  planId?: string,
  eventId?: string,
) {
  return useServiceMutation(
    (
      service,
      input: { readonly chapterId: string; readonly confirm: boolean },
    ) =>
      input.confirm
        ? service.confirmUnderstandingChapter(planId!, input.chapterId)
        : service.unconfirmUnderstandingChapter(planId!, input.chapterId),
    {
      invalidateQueries: () =>
        [
          planId ? queryKeyRegistry.corporate.briefUnderstanding(planId) : null,
          planId
            ? queryKeyRegistry.corporate.briefUnderstandingReviewStatus(planId)
            : null,
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

/** Confirms all canonical Brief Understanding chapters in one governed action. */
export function useConfirmAllUnderstandingChaptersMutation(
  planId?: string,
  eventId?: string,
) {
  return useServiceMutation(
    (service) => service.confirmAllUnderstandingChapters(planId!),
    {
      invalidateQueries: () =>
        [
          planId ? queryKeyRegistry.corporate.briefUnderstanding(planId) : null,
          planId
            ? queryKeyRegistry.corporate.briefUnderstandingReviewStatus(planId)
            : null,
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useCreateBriefUnderstandingReviewLinkMutation(
  planId?: string,
  eventId?: string,
) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, clientEmails: readonly string[]) =>
      service.createBriefUnderstandingReviewLink(planId!, clientEmails),
    {
      onSuccess: () => {
        if (planId) {
          void queryClient.invalidateQueries({
            queryKey: queryKeyRegistry.corporate.briefUnderstanding(planId),
          });
          void queryClient.invalidateQueries({
            queryKey:
              queryKeyRegistry.corporate.briefUnderstandingReviewStatus(planId),
          });
          if (eventId) {
            void queryClient.invalidateQueries({
              queryKey: ["client-portal-access", eventId],
            });
          }
        }
      },
    },
  );
}

export function useBriefUnderstandingReviewStatus(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.briefUnderstandingReviewStatus(planId ?? "none"),
    (service) => service.getBriefUnderstandingReviewStatus(planId!),
    { enabled: !!planId, staleTime: 30_000 },
  );
}

export function useDeleteServiceMutation(eventId?: string, planId?: string) {
  return useServiceMutation(
    (service, serviceId: string) => service.deleteService(planId!, serviceId),
    {
      invalidateQueries: () =>
        [
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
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
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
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
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.services(planId) : null,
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
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.services(planId) : null,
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
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.services(planId) : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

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
          eventId ? queryKeyRegistry.corporate.planningIssues(eventId) : null,
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.services(planId) : null,
          planId ? queryKeyRegistry.corporate.readiness(planId) : null,
          planId
            ? queryKeyRegistry.corporate.openItemRiskConversions(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useOpenItemRiskConversions(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.openItemRiskConversions(planId ?? "none"),
    (service) => service.getOpenItemRiskConversions(planId!),
    { staleTime: 30_000, enabled: !!planId },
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
          queryKeyRegistry.corporate.dashboardSnapshotByEvent(input.eventId),
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.dependencies(planId) : null,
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
          queryKeyRegistry.corporate.dashboardSnapshotByEvent(input.eventId),
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId ? queryKeyRegistry.corporate.dependencies(planId) : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useCorporateRisks(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.risks(planId ?? "none"),
    (service) => service.getRiskItems(planId!),
    { staleTime: 60_000, enabled: !!planId },
  );
}

export function usePlanningIssues(eventId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.planningIssues(eventId ?? "none"),
    (service) => service.getPlanningIssues(eventId!),
    { staleTime: 30_000, enabled: !!eventId },
  );
}

export function useResolvePlanningIssueMutation(
  eventId?: string,
  planId?: string,
) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (
      service,
      input: {
        readonly issueId: string;
        readonly answer: Record<string, unknown>;
        readonly applyToEventDetails?: boolean;
      },
    ) =>
      service.resolvePlanningIssue({
        eventId: eventId!,
        issueId: input.issueId,
        answer: input.answer,
        applyToEventDetails: input.applyToEventDetails,
      }),
    {
      invalidateQueries: () =>
        [
          eventId ? queryKeyRegistry.corporate.planningIssues(eventId) : null,
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          eventId ? queryKeyRegistry.events.detail(eventId) : null,
          eventId ? queryKeyRegistry.events.plannerBlueprint(eventId) : null,
          queryKeyRegistry.events.all,
          eventId ? queryKeyRegistry.collaboration.myWork(eventId) : null,
          eventId ? queryKeyRegistry.collaboration.activity(eventId) : null,
          planId ? queryKeyRegistry.corporate.briefUnderstanding(planId) : null,
          planId
            ? queryKeyRegistry.corporate.briefUnderstandingReviewStatus(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
      onSuccess: async (result) => {
        if (eventId) {
          queryClient.setQueryData(
            queryKeyRegistry.corporate.planningIssues(eventId),
            (current: unknown) =>
              Array.isArray(current)
                ? current.map((issue) =>
                    typeof issue === "object" &&
                    issue !== null &&
                    "id" in issue &&
                    issue.id === result.issue.id
                      ? result.issue
                      : issue,
                  )
                : current,
          );
        }
        const effectivePlanId =
          planId ??
          (
            queryClient.getQueryData(
              queryKeyRegistry.corporate.dashboardSnapshotByEvent(
                eventId ?? "",
              ),
            ) as { overview?: { planId?: string } } | undefined
          )?.overview?.planId;
        await Promise.all(
          [
            eventId ? queryKeyRegistry.corporate.planningIssues(eventId) : null,
            eventId
              ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
              : null,
            eventId ? queryKeyRegistry.events.detail(eventId) : null,
            eventId ? queryKeyRegistry.events.plannerBlueprint(eventId) : null,
            effectivePlanId
              ? queryKeyRegistry.corporate.briefUnderstanding(effectivePlanId)
              : null,
          ]
            .filter((key): key is NonNullable<typeof key> => key !== null)
            .map((queryKey) =>
              queryClient.refetchQueries({
                queryKey,
                type: "all",
              }),
            ),
        );
        if (effectivePlanId) {
          await queryClient.invalidateQueries({
            queryKey:
              queryKeyRegistry.corporate.briefUnderstandingReviewStatus(
                effectivePlanId,
              ),
          });
        }
      },
    },
  );
}

/** Creates the mutation used by governance reviewers to approve an answer. */
export function useApprovePlanningIssueMutation(
  eventId?: string,
  planId?: string,
) {
  return useServiceMutation(
    (service, input: { readonly issueId: string; readonly applyToEventDetails?: boolean }) =>
      service.approvePlanningIssueAnswer({
        eventId: eventId!,
        issueId: input.issueId,
        applyToEventDetails: input.applyToEventDetails,
      }),
    {
      invalidateQueries: () =>
        [
          eventId ? queryKeyRegistry.corporate.planningIssues(eventId) : null,
          planId ? queryKeyRegistry.corporate.briefUnderstanding(planId) : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

/** Creates the mutation used by governance reviewers to reject an answer. */
export function useRejectPlanningIssueMutation(
  eventId?: string,
  planId?: string,
) {
  return useServiceMutation(
    (service, input: { readonly issueId: string }) =>
      service.rejectPlanningIssueAnswer({
        eventId: eventId!,
        issueId: input.issueId,
      }),
    {
      invalidateQueries: () =>
        [
          eventId ? queryKeyRegistry.corporate.planningIssues(eventId) : null,
          planId ? queryKeyRegistry.corporate.briefUnderstanding(planId) : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useDismissPlanningIssueMutation(eventId?: string) {
  return useServiceMutation(
    (service, input: { readonly issueId: string }) =>
      service.dismissPlanningIssue({
        eventId: eventId!,
        issueId: input.issueId,
      }),
    {
      invalidateQueries: () =>
        [
          eventId ? queryKeyRegistry.corporate.planningIssues(eventId) : null,
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          eventId ? queryKeyRegistry.collaboration.myWork(eventId) : null,
          eventId ? queryKeyRegistry.collaboration.activity(eventId) : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useReopenPlanningIssueMutation(eventId?: string) {
  return useServiceMutation(
    (service, input: { readonly issueId: string }) =>
      service.reopenPlanningIssue({
        eventId: eventId!,
        issueId: input.issueId,
      }),
    {
      invalidateQueries: () =>
        eventId
          ? [
              queryKeyRegistry.corporate.planningIssues(eventId),
              queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId),
              queryKeyRegistry.collaboration.myWork(eventId),
              queryKeyRegistry.collaboration.activity(eventId),
            ]
          : [],
    },
  );
}

export function useAssignPlanningIssueMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: { readonly issueId: string; readonly assigneeId: string | null },
    ) =>
      input.assigneeId
        ? service.assignPlanningIssue({
            eventId: eventId!,
            issueId: input.issueId,
            assigneeId: input.assigneeId,
          })
        : service.unassignPlanningIssue({
            eventId: eventId!,
            issueId: input.issueId,
          }),
    {
      invalidateQueries: () =>
        eventId
          ? [
              queryKeyRegistry.corporate.planningIssues(eventId),
              queryKeyRegistry.collaboration.myWork(eventId),
              queryKeyRegistry.collaboration.activity(eventId),
            ]
          : [],
    },
  );
}

export function useSetPlanningIssueDueDateMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: { readonly issueId: string; readonly dueDate: string | null },
    ) =>
      service.setPlanningIssueDueDate({
        eventId: eventId!,
        issueId: input.issueId,
        dueDate: input.dueDate,
      }),
    {
      invalidateQueries: () =>
        eventId
          ? [
              queryKeyRegistry.corporate.planningIssues(eventId),
              queryKeyRegistry.collaboration.myWork(eventId),
              queryKeyRegistry.collaboration.activity(eventId),
            ]
          : [],
    },
  );
}

export function useBigIdea(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.bigIdea(planId ?? "none"),
    (service) => service.getBigIdea(planId!),
    { staleTime: Infinity, enabled: !!planId },
  );
}

export function useGenerateBigIdeaMutation(planId?: string) {
  return useServiceMutation((service) => service.generateBigIdea(planId!), {
    invalidateQueries: () =>
      planId ? [queryKeyRegistry.corporate.bigIdea(planId)] : [],
  });
}

export function useRegenerateBigIdeaSectionMutation(planId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, sectionKey: string) =>
      service.regenerateBigIdeaSection(planId!, sectionKey),
    {
      onSuccess: (updatedBigIdea) => {
        if (planId && updatedBigIdea) {
          queryClient.setQueryData(
            queryKeyRegistry.corporate.bigIdea(planId),
            updatedBigIdea,
          );
        }
      },
    },
  );
}

export function useUpdateBigIdeaSection(planId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, fields: Record<string, unknown>) =>
      service.patchBigIdeaDraft(planId!, fields),
    {
      onSuccess: (updatedBigIdea) => {
        if (planId && updatedBigIdea) {
          queryClient.setQueryData(
            queryKeyRegistry.corporate.bigIdea(planId),
            updatedBigIdea,
          );
        }
      },
    },
  );
}

export function useCapabilityCatalog(
  planId?: string,
  capability?: EventCapability,
) {
  return useServiceQuery(
    queryKeyRegistry.corporate.capabilityCatalog(
      planId ?? "none",
      capability ?? "none",
    ),
    (service) => service.getCapabilityCatalog(planId!, capability!),
    { staleTime: 60_000, enabled: !!planId && !!capability },
  );
}

export function useCapabilityCatalogList(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.capabilityCatalogList(planId ?? "none"),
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
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId && capability
            ? queryKeyRegistry.corporate.capabilityCatalog(planId, capability)
            : null,
          planId
            ? queryKeyRegistry.corporate.capabilityCatalogList(planId)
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
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          planId
            ? queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId)
            : null,
          planId && capability
            ? queryKeyRegistry.corporate.capabilityCatalog(planId, capability)
            : null,
          planId
            ? queryKeyRegistry.corporate.capabilityCatalogList(planId)
            : null,
        ].filter((key): key is NonNullable<typeof key> => key !== null),
    },
  );
}

export function useApproveBigIdeaMutation(planId?: string, eventId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation((service) => service.approveBigIdea(planId!), {
    onSuccess: (approved) => {
      if (planId && approved) {
        queryClient.setQueryData(
          queryKeyRegistry.corporate.bigIdea(planId),
          approved,
        );
      }
      if (eventId) {
        void queryClient.invalidateQueries({
          queryKey:
            queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId),
        });
      }
    },
  });
}

export function useExportBigIdeaMutation(planId?: string) {
  return useServiceMutation((service, format: "pdf" | "docx") =>
    service.exportBigIdea(planId!, format),
  );
}

export function useExportBriefUnderstandingMutation(planId?: string) {
  return useServiceMutation((service, format: "pdf" | "docx") =>
    service.exportBriefUnderstanding(planId!, format),
  );
}

export function useCreateBigIdeaReviewLinkMutation(planId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, clientEmails: readonly string[]) =>
      service.createBigIdeaReviewLink(planId!, clientEmails),
    {
      onSuccess: () => {
        if (planId) {
          void queryClient.invalidateQueries({
            queryKey: queryKeyRegistry.corporate.bigIdeaReviewStatus(planId),
          });
          void queryClient.invalidateQueries({
            queryKey: queryKeyRegistry.corporate.bigIdea(planId),
          });
        }
      },
    },
  );
}

export function useRetryBigIdeaReviewDeliveryMutation(planId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, input: { batchId: string; clientEmails: readonly string[] }) =>
      service.retryBigIdeaReviewDelivery(planId!, input.batchId, input.clientEmails),
    {
      onSuccess: () => {
        if (planId) {
          void queryClient.invalidateQueries({
            queryKey: queryKeyRegistry.corporate.bigIdeaReviewStatus(planId),
          });
        }
      },
    },
  );
}

export function useBigIdeaReviewStatus(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.bigIdeaReviewStatus(planId ?? "none"),
    (service) => service.getBigIdeaReviewStatus(planId!),
    { enabled: !!planId, staleTime: 30_000 },
  );
}

export function useAudience(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.audience(`${planId ?? "none"}`),
    (service) => service.getAudience(planId!),
    { enabled: !!planId, staleTime: 30_000 },
  );
}

export function useUpdateAudienceMutation(planId: string, eventId?: string) {
  return useServiceMutation(
    (service, dto) => service.updateAudience(planId, dto as AudienceDto),
    {
      invalidateQueries: () =>
        [
          queryKeyRegistry.corporate.audience(planId),
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId),
        ].filter((q) => q != null),
    },
  );
}

export function useObjectives(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.detail(`${planId ?? "none"}-objectives`),
    (service) => service.getObjectives(planId!),
    { enabled: !!planId, staleTime: 30_000 },
  );
}

export function useSaveObjectivesMutation(planId: string, eventId?: string) {
  return useServiceMutation(
    (service, objectives) =>
      service.saveObjectives(planId, objectives as ObjectiveDto[]),
    {
      invalidateQueries: () =>
        [
          queryKeyRegistry.corporate.detail(`${planId}-objectives`),
          eventId
            ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
            : null,
          queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId),
        ].filter((q) => q != null),
    },
  );
}

export function useObjectivesDraft(planId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.detail(`${planId ?? "none"}-objectives-draft`),
    (service) => service.getObjectivesDraft(planId!),
    { enabled: !!planId, staleTime: 30_000 },
  );
}

export function useApplyObjectivesDraftMutation(
  planId: string,
  eventId?: string,
) {
  return useServiceMutation((service) => service.applyObjectivesDraft(planId), {
    invalidateQueries: () =>
      [
        queryKeyRegistry.corporate.detail(`${planId}-objectives`),
        queryKeyRegistry.corporate.detail(`${planId}-objectives-draft`),
        eventId
          ? queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId)
          : null,
        queryKeyRegistry.corporate.dashboardSnapshotByPlan(planId),
      ].filter((q) => q != null),
  });
}

export function useDismissObjectivesDraftMutation(planId: string) {
  return useServiceMutation(
    (service) => service.dismissObjectivesDraft(planId),
    {
      invalidateQueries: () => [
        queryKeyRegistry.corporate.detail(`${planId}-objectives-draft`),
      ],
    },
  );
}

export function useEscalatePlanningIssueMutation(eventId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (
      service,
      vars: { issueId: string; clientEmail: string; clientName: string },
    ) =>
      service.escalatePlanningIssue(
        eventId!,
        vars.issueId,
        vars.clientEmail,
        vars.clientName,
      ),
    {
      onSuccess: (_, vars) => {
        void queryClient.invalidateQueries({
          queryKey: queryKeyRegistry.corporate.issueEscalation(vars.issueId),
        });
        if (eventId) {
          void queryClient.invalidateQueries({
            queryKey: queryKeyRegistry.corporate.planningIssues(eventId),
          });
        }
      },
    },
  );
}

export function useIssueEscalationStatus(eventId?: string, issueId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.issueEscalation(issueId ?? "none"),
    (service) => service.getIssueEscalationStatus(eventId!, issueId!),
    { enabled: !!eventId && !!issueId, staleTime: 30_000 },
  );
}

export function usePreviewEventImpactMutation(eventId?: string) {
  return useServiceMutation(
    (service, vars: { changedFields: Record<string, unknown> }) =>
      service.previewEventImpact(eventId!, vars.changedFields),
  );
}

export function useApplyEventChangesMutation(eventId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (
      service,
      vars: { changedFields: Record<string, unknown>; previewId?: string },
    ) =>
      service.applyEventChanges(eventId!, vars.changedFields, vars.previewId),
    {
      onSuccess: () => {
        void queryClient.invalidateQueries({ queryKey: queryKeyRegistry.events.all });
        void queryClient.invalidateQueries({ queryKey: queryKeyRegistry.corporate.all });
        if (eventId) {
          void queryClient.invalidateQueries({
            queryKey:
              queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId),
          });
          void queryClient.invalidateQueries({
            queryKey: queryKeyRegistry.corporate.planningIssues(eventId),
          });
        }
      },
    },
  );
}

export function useRevertEventChangesMutation(eventId?: string) {
  const queryClient = useQueryClient();
  return useServiceMutation(
    (service, vars: { batchId: string }) =>
      service.revertEventChanges(eventId!, vars.batchId),
    {
      onSuccess: () => {
        if (eventId) {
          void queryClient.invalidateQueries({
            queryKey:
              queryKeyRegistry.corporate.dashboardSnapshotByEvent(eventId),
          });
        }
      },
    },
  );
}

export function useIssueBlastRadius(eventId?: string, issueId?: string) {
  return useServiceQuery(
    queryKeyRegistry.corporate.issueBlastRadius(eventId ?? "", issueId ?? ""),
    (service) => service.getIssueBlastRadius(eventId!, issueId!),
    { staleTime: 0, enabled: !!eventId && !!issueId },
  );
}
