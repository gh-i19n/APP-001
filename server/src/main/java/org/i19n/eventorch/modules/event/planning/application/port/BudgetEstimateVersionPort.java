package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetEstimateVersion;

import java.util.Optional;
import java.util.UUID;

public interface BudgetEstimateVersionPort {
    BudgetEstimateVersion save(BudgetEstimateVersion version);
    Optional<BudgetEstimateVersion> findById(UUID id);
}
