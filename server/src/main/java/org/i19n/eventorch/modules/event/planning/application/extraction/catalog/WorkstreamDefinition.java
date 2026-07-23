package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;

import java.util.List;

/**
 * Groups related external provider services for Coordination. This is not an
 * internal team-responsibility container; those responsibilities live in My
 * Work or their owning capability such as Budget.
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
