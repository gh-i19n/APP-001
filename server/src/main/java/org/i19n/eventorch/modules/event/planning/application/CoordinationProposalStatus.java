package org.i19n.eventorch.modules.event.planning.application;

import java.time.Instant;

/**
 * Describes where the Coordination generation handoff currently stands.
 *
 * The frontend can use this small application result instead of reverse
 * engineering nullable timestamps on the plan record.
 */
public record CoordinationProposalStatus(
        State state,
        boolean conceptLocked,
        boolean hasProposal,
        boolean proposalCurrent,
        boolean committedCurrent,
        Instant conceptLockedAt,
        Instant proposedAt,
        Instant committedAt,
        String catalogVersion,
        String message) {

    /** Names the planner-facing state of the Concept-to-Coordination proposal. */
    public enum State {
        NOT_READY,
        NONE,
        READY,
        COMMITTED,
        STALE
    }
}
