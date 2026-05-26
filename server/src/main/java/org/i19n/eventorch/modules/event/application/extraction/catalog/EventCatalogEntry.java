package org.i19n.eventorch.modules.event.application.extraction.catalog;

import org.i19n.eventorch.modules.event.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.domain.enums.Priority;
import org.i19n.eventorch.modules.event.domain.enums.ServiceCategory;
import org.i19n.eventorch.modules.event.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;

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
    List<String> dependsOnSlugs
) {
    public EventCatalogEntry {
        dependsOnSlugs = dependsOnSlugs == null ? List.of() : List.copyOf(dependsOnSlugs);
    }
}
