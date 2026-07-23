package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceCategory;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming;

import java.util.List;

/**
 * An externally delivered service scoped to its parent service workstream.
 * Internal duties are deliberately excluded: they become collaboration work
 * items and never acquire provider, sourcing, or service-readiness state.
 */
public record ServiceDefinition(
    String slug,
    String displayName,
    ServiceCategory category,
    Priority defaultPriority,
    ServiceTiming defaultTiming,
    ServiceRequirementStatus defaultStatus,
    PhaseScope requiredPhase,
    String defaultOwnerRole,
    String riskIfMissing,
    List<String> dependsOnSlugs,
    Integer durationDays,
    Integer finishByOffsetDays,
    /** Null = always included. Non-null = included only when the condition is met against the brief. */
    ServiceCondition condition
) {
    public ServiceDefinition {
        dependsOnSlugs = dependsOnSlugs == null ? List.of() : List.copyOf(dependsOnSlugs);
    }

    /** Reports whether approved brief evidence is required before this service is generated. */
    public boolean isConditional() {
        return condition != null;
    }
}
