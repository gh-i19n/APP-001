package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetEstimateVersion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface BudgetEstimateVersionRepository extends JpaRepository<BudgetEstimateVersion, UUID> {
}
