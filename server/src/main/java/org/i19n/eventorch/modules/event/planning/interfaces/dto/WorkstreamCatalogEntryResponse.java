package org.i19n.eventorch.modules.event.planning.interfaces.dto;

/**
 * One workstream template from the corporate planning catalog. The active flag
 * tells the UI whether this template is already present in the current plan.
 */
public record WorkstreamCatalogEntryResponse(
        String slug,
        String name,
        String description,
        String ownerRole,
        String priority,
        int responsibilities,
        int services,
        int activeServices,
        boolean active) {
}
