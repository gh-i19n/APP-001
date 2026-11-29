package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.RiskDecision;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface RiskDecisionRepository extends JpaRepository<RiskDecision, UUID> {
    List<RiskDecision> findByRiskItemIdOrderByCreatedAtDesc(UUID riskItemId);
    List<RiskDecision> findByRiskItemIdInOrderByCreatedAtDesc(List<UUID> riskItemIds);
}
