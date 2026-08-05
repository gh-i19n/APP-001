package org.i19n.eventorch.modules.event.planning.interfaces.dto;

/**
 * One purchasable service from the catalog, as offered to the planner.
 *
 * <p>{@code active} says the plan already carries this service, so the picker can
 * show it as added rather than offering it twice. {@code custom} marks a service
 * the planner added by hand, which the catalog never described.
 */
public record CapabilityCatalogServiceResponse(
    String slug,
    String name,
    String category,
    String priority,
    String ownerRole,
    String riskIfMissing,
    boolean active,
    boolean custom
) {}
