package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.CoordinationProposalStatus;

import java.time.Instant;

/**
 * HTTP response for the current Coordination proposal review state.
 *
 * This DTO gives the UI direct flags and copy-ready state names, while the
 * application service remains responsible for calculating the state.
 */
public record CoordinationProposalStatusResponse(
        CoordinationProposalStatus.State state,
        boolean conceptLocked,
        boolean hasProposal,
        boolean proposalCurrent,
        boolean committedCurrent,
        Instant conceptLockedAt,
        Instant proposedAt,
        Instant committedAt,
        String catalogVersion,
        String message) {

    /** Maps the application-layer status result into the API response shape. */
    public static CoordinationProposalStatusResponse from(CoordinationProposalStatus status) {
        return new CoordinationProposalStatusResponse(
                status.state(),
                status.conceptLocked(),
                status.hasProposal(),
                status.proposalCurrent(),
                status.committedCurrent(),
                status.conceptLockedAt(),
                status.proposedAt(),
                status.committedAt(),
                status.catalogVersion(),
                status.message());
    }
}
