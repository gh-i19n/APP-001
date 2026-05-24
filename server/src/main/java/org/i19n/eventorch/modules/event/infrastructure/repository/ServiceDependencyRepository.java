package org.i19n.eventorch.modules.event.infrastructure.repository;

import org.i19n.eventorch.modules.event.domain.model.ServiceDependency;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ServiceDependencyRepository extends JpaRepository<ServiceDependency, UUID> {

    List<ServiceDependency> findByEventId(UUID eventId);

    Optional<ServiceDependency> findByUpstreamServiceIdAndDownstreamServiceId(UUID upstreamId, UUID downstreamId);

    Optional<ServiceDependency> findByEventIdAndUpstreamServiceIdAndDownstreamServiceId(
        UUID eventId,
        UUID upstreamId,
        UUID downstreamId
    );

    void deleteByUpstreamServiceIdOrDownstreamServiceId(UUID upstreamId, UUID downstreamId);
}
