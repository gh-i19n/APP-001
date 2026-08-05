package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import java.util.List;

/** The whole catalog for a plan: every capability with the services it can buy. */
public record CapabilityCatalogListResponse(
        List<CapabilityCatalogResponse> capabilities) {
}
