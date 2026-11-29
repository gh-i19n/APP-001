package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.ProcurementService;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ProcurementRfp;
import org.i19n.eventorch.modules.event.planning.domain.coordination.RfpCandidate;
import org.i19n.eventorch.modules.event.planning.domain.coordination.RfpProposal;
import org.i19n.eventorch.modules.event.planning.domain.enums.ProcurementRfpStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

/** Public response for the new package-centred RFP workspace. */
public record ProcurementWorkspaceResponse(
    UUID eventId,
    String eventTimezone,
    boolean eventTimezoneConfigured,
    List<RfpDto> rfps
) {

    /** Maps the application read model without exposing JPA entities. */
    public static ProcurementWorkspaceResponse from(
        ProcurementService.ProcurementWorkspace workspace
    ) {
        return new ProcurementWorkspaceResponse(
            workspace.eventId(),
            workspace.eventTimezone(),
            workspace.eventToday() != null,
            workspace.rfps().stream().map(item -> RfpDto.from(item, workspace.eventToday())).toList());
    }

    /** One RFP with its shortlist and proposals. */
    public record RfpDto(
        UUID id,
        UUID deliveryPackageId,
        UUID serviceEngagementId,
        String title,
        String scope,
        String evaluationCriteria,
        LocalDate responseDeadline,
        boolean responseDeadlineMissed,
        String responseDeadlineState,
        String status,
        Instant issuedAt,
        Instant awardedAt,
        UUID awardApprovedBy,
        Instant awardApprovedAt,
        String recommendationReturnReason,
        UUID recommendationReturnedBy,
        Instant recommendationReturnedAt,
        List<CandidateDto> candidates,
        List<ProposalDto> proposals
    ) {
        /** Maps one procurement round and its children. */
        static RfpDto from(ProcurementService.RfpView view, LocalDate eventToday) {
            ProcurementRfp item = view.rfp();
            boolean hasDeadline = item.getResponseDeadline() != null;
            boolean deadlineActive = item.getStatus() == ProcurementRfpStatus.ISSUED
                || item.getStatus() == ProcurementRfpStatus.RESPONSES_RECEIVED;
            boolean deadlineMissed = hasDeadline && eventToday != null
                && item.getResponseDeadline().isBefore(eventToday)
                && view.proposals().isEmpty();
            String deadlineState = !hasDeadline ? "NO_DEADLINE"
                : eventToday == null
                    ? deadlineActive ? "EVENT_TIMEZONE_REQUIRED" : "NOT_EVALUATED"
                    : item.getResponseDeadline().isBefore(eventToday) ? "OVERDUE" : "OPEN";
            return new RfpDto(
                item.getId(),
                item.getDeliveryPackageId(),
                item.getServiceEngagementId(),
                item.getTitle(),
                item.getScope(),
                item.getEvaluationCriteria(),
                item.getResponseDeadline(),
                item.getStatus() == ProcurementRfpStatus.ISSUED && deadlineMissed,
                deadlineState,
                item.getStatus().name(),
                item.getIssuedAt(),
                item.getAwardedAt(),
                item.getAwardApprovedBy(),
                item.getAwardApprovedAt(),
                item.getRecommendationReturnReason(),
                item.getRecommendationReturnedBy(),
                item.getRecommendationReturnedAt(),
                view.candidates().stream().map(CandidateDto::from).toList(),
                view.proposals().stream().map(ProposalDto::from).toList());
        }
    }

    /** Vendor shortlist entry for one RFP. */
    public record CandidateDto(
        UUID id,
        UUID providerId,
        String providerName,
        String contactEmail,
        String contactPhone,
        String status,
        Instant invitedAt,
        Instant respondedAt,
        Instant invitationExpiresAt,
        Instant invitationOpenedAt,
        String responseNote
    ) {
        /** Maps a vendor snapshot into the API response. */
        static CandidateDto from(RfpCandidate item) {
            return new CandidateDto(
                item.getId(), item.getProviderId(), item.getProviderName(),
                item.getContactEmail(), item.getContactPhone(), item.getStatus().name(),
                item.getInvitedAt(), item.getRespondedAt(), item.getInvitationExpiresAt(),
                item.getInvitationOpenedAt(), item.getResponseNote());
        }
    }

    /** Commercial response received from a shortlisted vendor. */
    public record ProposalDto(
        UUID id,
        UUID candidateId,
        BigDecimal proposedAmount,
        String currency,
        String deliverySummary,
        String terms,
        LocalDate validUntil,
        String status
    ) {
        /** Maps one proposal into the API response. */
        static ProposalDto from(RfpProposal item) {
            return new ProposalDto(
                item.getId(), item.getCandidateId(), item.getProposedAmount(),
                item.getCurrency(), item.getDeliverySummary(), item.getTerms(),
                item.getValidUntil(), item.getStatus().name());
        }
    }
}
