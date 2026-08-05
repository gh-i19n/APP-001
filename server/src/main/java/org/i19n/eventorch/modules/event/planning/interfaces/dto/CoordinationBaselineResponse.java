package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.BaselineCoordinationService;

import java.time.Instant;
import java.util.UUID;

/** Identifies the immutable package/commercial snapshot created at the gate. */
public record CoordinationBaselineResponse(
    UUID baselineId,
    int version,
    Instant baselinedAt
) {
    /** Maps the application result into its HTTP contract. */
    public static CoordinationBaselineResponse from(
        BaselineCoordinationService.BaselineResult result
    ) {
        return new CoordinationBaselineResponse(
            result.baselineId(),
            result.version(),
            result.baselinedAt()
        );
    }
}

