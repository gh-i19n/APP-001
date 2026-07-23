package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;

/**
 * Describes work the event team remains accountable for inside a workstream.
 *
 * A responsibility is not a purchasable service and therefore has no provider,
 * contract, or supplier lifecycle. It starts unassigned and may later be
 * assigned to a planner, at which point My Work can project it for that person.
 */
public record ResponsibilityDefinition(
    String slug,
    String title,
    String description,
    String suggestedOwnerRole,
    Priority priority,
    String sourceType
) {}
