package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.domain.model.BlueprintReviewItem;

import java.time.Instant;
import java.util.UUID;

public record ReviewItemResponse(
    UUID id,
    String label,
    boolean passed,
    String detail,
    int displayOrder,
    Instant checkedAt
) {
    public static ReviewItemResponse from(BlueprintReviewItem item) {
        return new ReviewItemResponse(
            item.getId(),
            item.getLabel(),
            item.isPassed(),
            item.getDetail(),
            item.getDisplayOrder(),
            item.getCheckedAt()
        );
    }
}