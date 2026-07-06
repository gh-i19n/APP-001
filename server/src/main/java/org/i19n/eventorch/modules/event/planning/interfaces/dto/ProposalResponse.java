package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.ProposalStatus;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record ProposalResponse(
    UUID id,
    UUID serviceRequirementId,
    UUID providerId,
    UUID offeringId,
    UUID invitationId,
    String title,
    String proposedScope,
    BigDecimal proposedAmount,
    String currency,
    LocalDate validUntil,
    ProposalStatus status,
    String terms,
    Instant submittedAt,
    UUID reviewedBy,
    Instant reviewedAt,
    String reviewNotes,
    int version,
    Instant createdAt,
    Instant updatedAt
) {}
