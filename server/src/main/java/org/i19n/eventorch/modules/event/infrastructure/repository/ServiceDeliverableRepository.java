package org.i19n.eventorch.modules.event.infrastructure.repository;

import org.i19n.eventorch.modules.event.domain.model.ServiceDeliverable;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Collection;
import java.util.List;
import java.util.UUID;

public interface ServiceDeliverableRepository extends JpaRepository<ServiceDeliverable, UUID> {

    List<ServiceDeliverable> findByServiceIdOrderByCreatedAtAsc(UUID serviceId);

    List<ServiceDeliverable> findByServiceIdIn(Collection<UUID> serviceIds);

    long countByServiceId(UUID serviceId);

    void deleteByServiceId(UUID serviceId);
}
