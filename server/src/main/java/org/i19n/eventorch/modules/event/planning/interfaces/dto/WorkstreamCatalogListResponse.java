package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import java.util.List;

/**
 * Catalog-level workstream response used before a planner chooses a specific
 * workstream and opens its service catalog.
 */
public record WorkstreamCatalogListResponse(
        List<WorkstreamCatalogEntryResponse> workstreams) {
}
