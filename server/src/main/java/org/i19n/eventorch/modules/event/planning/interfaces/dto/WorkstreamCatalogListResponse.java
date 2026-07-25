package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import java.util.List;

/** Lists reusable delivery-lane templates for the Master Plan catalog picker. */
public record WorkstreamCatalogListResponse(
        List<WorkstreamCatalogEntryResponse> workstreams) {
}
