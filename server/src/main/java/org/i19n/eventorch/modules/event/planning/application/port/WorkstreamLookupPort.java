package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.Workstream;

import java.util.Optional;
import java.util.UUID;

/**
 * A read-only view of delivery lanes for services that need to check one without
 * owning plan generation.
 *
 * The budget needs this because a lane is the control account: before a service
 * can draw from a budget line, the two have to be shown to belong to the same
 * lane. Deliberately narrow — the full generation store is a much larger surface
 * than a funding check should depend on, and depending on it would couple money
 * to plan authoring.
 */
public interface WorkstreamLookupPort {

    /** Loads one lane by id, or empty when it does not exist. */
    Optional<Workstream> findWorkstreamById(UUID workstreamId);

    /**
     * Resolves a lane by the code a service stores.
     *
     * Services record their lane as a code string rather than a foreign key, and
     * the same lane may be stored as "venue-and-space" or "workstream-venue-and-space",
     * so callers must normalise before asking.
     */
    Optional<Workstream> findWorkstreamByPlanAndCode(UUID planId, String workstreamCode);
}
