package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.Deliverable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface DeliverableRepository extends JpaRepository<Deliverable, UUID> {

    List<Deliverable> findByServiceRequirementIdOrderBySortOrderAscCreatedAtAsc(UUID serviceRequirementId);

    long countByServiceRequirementIdAndStatusIn(UUID serviceRequirementId, List<String> statuses);

    void deleteByServiceRequirementId(UUID serviceRequirementId);
}
