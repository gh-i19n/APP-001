package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;

import java.util.List;

/**
 * Defines one accountable event-delivery lane in Coordination.
 *
 * Internal responsibilities and external provider services are separate child
 * collections because they have different ownership and lifecycle rules.
 */
public record WorkstreamDefinition(
    String slug,
    String displayName,
    String description,
    String defaultOwnerRole,
    Priority defaultPriority,
    String costCategoryCode,
    List<ResponsibilityDefinition> responsibilities,
    List<ServiceDefinition> services
) {
    public WorkstreamDefinition {
        responsibilities = responsibilities == null ? List.of() : List.copyOf(responsibilities);
        services = services == null ? List.of() : List.copyOf(services);
    }

    /** Rebuilds this lane with a narrowed service list, keeping everything else. */
    public WorkstreamDefinition withServices(List<ServiceDefinition> narrowedServices) {
        return new WorkstreamDefinition(
            slug, displayName, description, defaultOwnerRole, defaultPriority,
            costCategoryCode, responsibilities, narrowedServices);
    }
}
