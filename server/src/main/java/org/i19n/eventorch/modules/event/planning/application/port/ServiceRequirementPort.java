package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;

import java.util.Optional;
import java.util.UUID;

public interface ServiceRequirementPort {
    Optional<ServiceRequirement> findServiceRequirementById(UUID id);

    ServiceRequirement saveServiceRequirement(ServiceRequirement serviceRequirement);

    void clearBudgetLineId(UUID budgetLineId);
}
