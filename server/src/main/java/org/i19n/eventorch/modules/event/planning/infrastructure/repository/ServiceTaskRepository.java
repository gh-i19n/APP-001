package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceTask;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ServiceTaskRepository extends JpaRepository<ServiceTask, UUID> {

    List<ServiceTask> findByServiceRequirementIdOrderBySortOrderAscCreatedAtAsc(UUID serviceRequirementId);

    void deleteByServiceRequirementId(UUID serviceRequirementId);
}
