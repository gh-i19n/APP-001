package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;

import java.util.List;

/**
 * A workstream that owns its service list.
 * Services are not referenced by slug string — they are structurally nested here.
 */
public record WorkstreamDefinition(
    String slug,
    String displayName,
    String description,
    String defaultOwnerRole,
    Priority defaultPriority,
    List<ServiceDefinition> services
) {
    public WorkstreamDefinition {
        services = services == null ? List.of() : List.copyOf(services);
    }
}
