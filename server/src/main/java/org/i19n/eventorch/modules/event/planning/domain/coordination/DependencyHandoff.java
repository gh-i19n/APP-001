package org.i19n.eventorch.modules.event.planning.domain.coordination;

import java.time.Instant;
import java.util.UUID;

/** Immutable evidence of the specific preparation gate reviewed by a planner. */
public record DependencyHandoff(
    String scope, String prerequisite, String waitingWork,
    String predecessorEvidence, String successorEvidence, String rationale,
    String source, UUID reviewedBy, Instant reviewedAt
) {
    public static final String HANDOFF = "HANDOFF";
    public static final String PACKAGE_SEQUENCE = "PACKAGE_SEQUENCE";

    public DependencyHandoff {
        if (!HANDOFF.equals(scope) && !PACKAGE_SEQUENCE.equals(scope))
            throw new IllegalArgumentException("Choose a specific handoff or whole-package sequence.");
        prerequisite = required(prerequisite, 1000, "Describe what must be ready.");
        waitingWork = required(waitingWork, 1000, "Describe the preparation work that needs it.");
        predecessorEvidence = optional(predecessorEvidence, 2000);
        successorEvidence = optional(successorEvidence, 2000);
        rationale = optional(rationale, 2000);
        if (!"AI_REVIEWED".equals(source) && !"PLANNER_REVIEWED".equals(source))
            throw new IllegalArgumentException("A dependency needs a reviewed source.");
        if (reviewedBy == null || reviewedAt == null)
            throw new IllegalArgumentException("A dependency needs a recorded reviewer.");
    }

    private static String required(String value, int max, String message) {
        if (value == null || value.isBlank() || value.length() > max)
            throw new IllegalArgumentException(message);
        return value.strip();
    }

    private static String optional(String value, int max) {
        if (value == null) return null;
        if (value.length() > max) throw new IllegalArgumentException("Keep dependency evidence under " + max + " characters.");
        return value.strip();
    }
}
