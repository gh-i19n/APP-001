import { deliveryPackagesQueryKeys } from "@/features/delivery-packages/services/query-keys";
import { documentsQueryKeys } from "@/features/documents/services/query-keys";
import { procurementQueryKeys } from "@/features/procurement/services/query-keys";
import { createServiceHooks } from "@/infrastructure/query/use-service-query";
import { dependencies } from "@/infrastructure/services/dependencies";
import type { ProcurementPlanningService } from "../services/planning-service";

const { useServiceQuery, useServiceMutation } =
  createServiceHooks<ProcurementPlanningService>(
    dependencies.PLANNING_PROCUREMENT,
  );

/** Loads the package-centred RFP workspace without reading the legacy service graph. */
export function useProcurementWorkspace(eventId?: string) {
  return useServiceQuery(
    procurementQueryKeys.planning.procurement(eventId ?? ""),
    (service) => service.getProcurementWorkspace(eventId!),
    { enabled: Boolean(eventId), staleTime: 0, refetchOnWindowFocus: true },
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
        eventId ? [procurementQueryKeys.planning.procurement(eventId)] : [],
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
        eventId ? [procurementQueryKeys.planning.procurement(eventId)] : [],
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
        eventId ? [procurementQueryKeys.planning.procurement(eventId)] : [],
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
        eventId ? [procurementQueryKeys.planning.procurement(eventId)] : [],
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
        eventId ? [procurementQueryKeys.planning.procurement(eventId)] : [],
    },
  );
}

/** Opens a prepared RFP so planners can invite suppliers individually. */
export function useIssueProcurementRfpMutation(eventId?: string) {
  return useServiceMutation(
    (service, rfpId: string) => service.issueProcurementRfp(eventId!, rfpId),
    {
      invalidateQueries: () =>
        eventId ? [procurementQueryKeys.planning.procurement(eventId)] : [],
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
    ) =>
      service.inviteRfpCandidate(
        eventId!,
        input.rfpId,
        input.candidateId,
        input.recipientEmail,
      ),
    {
      invalidateQueries: () =>
        eventId ? [procurementQueryKeys.planning.procurement(eventId)] : [],
    },
  );
}

/** Revokes one supplier's quote-request link. */
export function useRevokeRfpCandidateInvitationMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: { readonly rfpId: string; readonly candidateId: string },
    ) =>
      service.revokeRfpCandidateInvitation(
        eventId!,
        input.rfpId,
        input.candidateId,
      ),
    {
      invalidateQueries: () =>
        eventId ? [procurementQueryKeys.planning.procurement(eventId)] : [],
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
        eventId ? [procurementQueryKeys.planning.procurement(eventId)] : [],
    },
  );
}

/** A recommendation changes both the sourcing queue and forecast evidence. */
export function useRecommendRfpProposalMutation(eventId?: string) {
  return useServiceMutation(
    (service, input: { readonly rfpId: string; readonly proposalId: string }) =>
      service.recommendRfpProposal(eventId!, input.rfpId, input.proposalId),
    {
      invalidateQueries: () =>
        eventId
          ? [
              procurementQueryKeys.planning.procurement(eventId),
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
            ]
          : [],
    },
  );
}

export function useReturnRfpRecommendationMutation(eventId?: string) {
  return useServiceMutation(
    (service, input: { readonly rfpId: string; readonly reason: string }) =>
      service.returnRfpRecommendation(eventId!, input.rfpId, input.reason),
    {
      invalidateQueries: () =>
        eventId ? [procurementQueryKeys.planning.procurement(eventId)] : [],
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
              procurementQueryKeys.planning.procurement(eventId),
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
            ]
          : [],
    },
  );
}

export function useSubmitDirectBookingMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly engagementId: string;
        readonly providerName: string;
        readonly amount: number;
        readonly offer: File;
      },
    ) =>
      service.submitDirectBooking(
        eventId!,
        input.packageId,
        input.engagementId,
        input.providerName,
        input.amount,
        input.offer,
      ),
    {
      invalidateQueries: () =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              documentsQueryKeys.planning.documents(eventId),
            ]
          : [],
    },
  );
}

export function useDecideDirectBookingMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly engagementId: string;
        readonly approved: boolean;
        readonly reason: string;
      },
    ) =>
      service.decideDirectBooking(
        eventId!,
        input.packageId,
        input.engagementId,
        input.approved,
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

export function useConfirmDirectBookingMutation(eventId?: string) {
  return useServiceMutation(
    (
      service,
      input: {
        readonly packageId: string;
        readonly engagementId: string;
        readonly reference: string;
        readonly agreement: File;
      },
    ) =>
      service.confirmDirectBooking(
        eventId!,
        input.packageId,
        input.engagementId,
        input.reference,
        input.agreement,
      ),
    {
      invalidateQueries: () =>
        eventId
          ? [
              deliveryPackagesQueryKeys.planning.coordinationCommercialWorkspace(
                eventId,
              ),
              documentsQueryKeys.planning.documents(eventId),
            ]
          : [],
    },
  );
}
