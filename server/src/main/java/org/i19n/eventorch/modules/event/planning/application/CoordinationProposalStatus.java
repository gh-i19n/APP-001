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
        /**
         * Whether the plan has any active delivery lane yet. Distinct from
         * {@code committedCurrent}: a plan can have been committed for an older
         * Concept baseline and still hold lanes, and a brand-new plan holds
         * none. The Coordination entry prompt keys off this, because "there is
         * nothing here to work with" is the state it exists to catch.
         */
        boolean workstreamsGenerated,
        /**
         * Whether a budget line has been added, edited, or removed since the
         * lanes were generated.
         *
         * <p>This matters because generation <em>reads</em> the budget lines to
         * decide which services exist. Once a planner edits the budget, the
         * committed lanes were derived from figures that no longer hold — so
         * the plan is quietly out of date in a way nothing on screen admitted
         * before this flag existed.
         */
        boolean budgetChangedSinceGeneration,
        String message) {

    /** Names the planner-facing state of the Concept-to-Coordination proposal. */
    public enum State {
        NOT_READY,
        NONE,
        READY,
        COMMITTED,
        STALE,
        /**
         * Lanes exist and match the Concept, but the budget they were generated
         * from has since changed. Distinct from {@link #STALE}, which means the
         * Concept baseline itself moved: the planner needs to be told which
         * input drifted, because the remedy and the wording differ.
         */
        BUDGET_CHANGED
    }
}
