package org.i19n.eventorch.modules.providermgmt.interfaces.dto;

import org.i19n.eventorch.modules.providermgmt.domain.model.ProviderAssignment;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record ProviderAssignmentResponse(
    UUID id,
    UUID serviceRequirementId,
    UUID providerId,
    UUID offeringId,
    String status,
    String agreedScope,
    BigDecimal agreedCost,
    String contractReference,
    LocalDate startDate,
    LocalDate endDate,
    UUID invitationId,
    UUID assignedBy,
    Instant assignedAt,
    Instant createdAt,
    Instant updatedAt
) {
    public static ProviderAssignmentResponse from(ProviderAssignment a) {
        return new ProviderAssignmentResponse(
            a.getId(), a.getServiceRequirementId(), a.getProviderId(),
            a.getOfferingId(), a.getStatus(), a.getAgreedScope(),
            a.getAgreedCost(), a.getContractReference(),
            a.getStartDate(), a.getEndDate(), a.getInvitationId(),
            a.getAssignedBy(), a.getAssignedAt(),
            a.getCreatedAt(), a.getUpdatedAt()
        );
    }
}
