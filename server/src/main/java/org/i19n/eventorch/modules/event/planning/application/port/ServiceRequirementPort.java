package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;

import java.util.Collection;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ServiceRequirementPort {
    Optional<ServiceRequirement> findServiceRequirementById(UUID id);

    ServiceRequirement saveServiceRequirement(ServiceRequirement serviceRequirement);

    /**
     * Finds every service funded by any of the given budget lines.
     *
     * The funding link is stored on the service (`ServiceRequirement.budgetLineId`)
     * and points at the line, so a budget line cannot see what it funds without
     * asking this question. Takes a collection rather than a single id so the
     * Budget page resolves all of its lines in one query instead of one per row.
     */
    List<ServiceRequirement> findByBudgetLineIdIn(Collection<UUID> budgetLineIds);

    void clearBudgetLineId(UUID budgetLineId);
}
