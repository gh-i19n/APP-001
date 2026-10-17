package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.RiskItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface RiskItemRepository extends JpaRepository<RiskItem, UUID> {

    List<RiskItem> findByPlanIdOrderByLikelihoodDescImpactDesc(UUID planId);

    Optional<RiskItem> findByIdAndPlanId(UUID id, UUID planId);

    Optional<RiskItem> findByPlanIdAndSourceKey(UUID planId, String sourceKey);

    void deleteByPlanId(UUID planId);
}
