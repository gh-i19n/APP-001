package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.domain.planning.MissingField;

import java.time.Instant;
import java.util.UUID;

public record MissingFieldAssignmentResponse(
    UUID id,
    UUID assignedTo,
    UUID assignedBy,
    Instant assignedAt
) {
    public static MissingFieldAssignmentResponse from(MissingField field) {
        return new MissingFieldAssignmentResponse(
            field.getId(),
            field.getAssignedTo(),
            field.getAssignedBy(),
            field.getAssignedAt()
        );
    }
}
