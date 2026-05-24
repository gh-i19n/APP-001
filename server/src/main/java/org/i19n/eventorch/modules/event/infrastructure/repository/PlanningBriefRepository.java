package org.i19n.eventorch.modules.event.infrastructure.repository;

import org.i19n.eventorch.modules.event.domain.planning.PlanningBrief;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PlanningBriefRepository extends JpaRepository<PlanningBrief, UUID> {

    Optional<PlanningBrief> findByIdAndOrganizationId(UUID id, UUID organizationId);

    List<PlanningBrief> findByEventIdOrderByCreatedAtDesc(UUID eventId);

    List<PlanningBrief> findByOrganizationIdOrderByCreatedAtDesc(UUID organizationId);
}
