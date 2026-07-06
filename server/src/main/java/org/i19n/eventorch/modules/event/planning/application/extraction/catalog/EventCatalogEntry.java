package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceCategory;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming;

import java.util.List;

public record EventCatalogEntry(
    String slug,
    String workstreamSlug,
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

    /** Back-compat constructor for entries without timing annotations. */
    public EventCatalogEntry(
        String slug,
        String workstreamSlug,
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
        this(slug, workstreamSlug, displayName, category, defaultPriority, defaultTiming,
            defaultStatus, requiredPhase, defaultOwnerRole, riskIfMissing, dependsOnSlugs,
            null, null);
    }
}
