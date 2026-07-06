package org.i19n.eventorch.modules.providermgmt.interfaces.dto;

import jakarta.validation.constraints.NotNull;

import java.math.BigDecimal;
import java.util.UUID;

public record CreateAssignmentRequest(
    @NotNull UUID providerId,
    UUID offeringId,
    String agreedScope,
    BigDecimal agreedCost,
    String startDate,
    String endDate,
    UUID invitationId
) {}
