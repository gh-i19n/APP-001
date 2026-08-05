package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceCategory;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming;

import java.util.List;

/**
 * Defines one externally delivered service that can be sourced from a provider.
 *
 * Every catalog entry is external by definition — something bought from
 * somebody. Internal work the event team does itself is a {@link TaskDefinition}
 * instead, and the two never nest: a task is never inside a service, and a
 * service is never inside a task. They are siblings under a capability.
 *
 * The {@code capability} field is what the budget files this service's money
 * under, so the plan and the budget finally group by the same thing.
 */
public record EventCatalogEntry(
    String slug,
    EventCapability capability,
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
    Integer finishByOffsetDays
) {
    public EventCatalogEntry {
        dependsOnSlugs = dependsOnSlugs == null ? List.of() : List.copyOf(dependsOnSlugs);
    }

    /** Creates an external service definition without optional timing offsets. */
    public EventCatalogEntry(
        String slug,
        EventCapability capability,
        String displayName,
        ServiceCategory category,
        Priority defaultPriority,
        ServiceTiming defaultTiming,
        ServiceRequirementStatus defaultStatus,
        PhaseScope requiredPhase,
        String defaultOwnerRole,
        String riskIfMissing,
        List<String> dependsOnSlugs
    ) {
        this(slug, capability, displayName, category, defaultPriority, defaultTiming,
            defaultStatus, requiredPhase, defaultOwnerRole, riskIfMissing, dependsOnSlugs,
            null, null);
    }
}
