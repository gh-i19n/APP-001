package org.i19n.eventorch.modules.event.infrastructure.repository;

import org.i19n.eventorch.modules.event.domain.model.PlannedDependency;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface PlannedDependencyRepository extends JpaRepository<PlannedDependency, UUID> {

    List<PlannedDependency> findByEventId(UUID eventId);

    Optional<PlannedDependency> findByEventIdAndUpstreamPlannedServiceIdAndDownstreamPlannedServiceId(
        UUID eventId, UUID upstreamId, UUID downstreamId);

    void deleteByEventId(UUID eventId);
}
