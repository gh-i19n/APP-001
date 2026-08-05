package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;

import java.util.List;

/**
 * One capability heading and the catalog services available under it.
 *
 * <p>Replaces the per-lane catalog response. The lane it described was a row a
 * planner created and could delete; a capability is a fixed enum heading, so this
 * carries no id and no lifecycle — only the heading and what can be bought under
 * it.
 *
 * <p>Tasks are absent on purpose: they are generated from the catalog for every
 * capability in the plan and are not something the planner picks from a list, so
 * they have no place in an "what can I add?" response.
 */
public record CapabilityCatalogResponse(
    EventCapability capability,
    String name,
    String description,
    List<CapabilityCatalogServiceResponse> services
) {}
