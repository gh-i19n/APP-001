package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import java.util.List;
import java.util.UUID;

public record BigIdeaReviewStatusResponse(
    UUID batchId,
    List<Recipient> recipients
) {
    public record Recipient(
        String status,
        String clientName,
        String clientEmail,
        String clientComment,
        String expiresAt,
        boolean expired,
        String deliveryStatus
    ) {}
}
