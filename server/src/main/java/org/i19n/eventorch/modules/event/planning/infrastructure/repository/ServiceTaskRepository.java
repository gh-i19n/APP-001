package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.ServiceTaskPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceTask;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ServiceTaskRepository extends JpaRepository<ServiceTask, UUID>, ServiceTaskPort {

    @Override
    default List<ServiceTask> findTasksByServiceRequirementId(UUID serviceRequirementId) {
        return findByServiceRequirementIdOrderBySortOrderAscCreatedAtAsc(serviceRequirementId);
    }

    @Override
    default java.util.Optional<ServiceTask> findServiceTaskById(UUID id) {
        return findById(id);
    }

    @Override
    default ServiceTask saveServiceTask(ServiceTask task) {
        return save(task);
    }

    List<ServiceTask> findByServiceRequirementIdOrderBySortOrderAscCreatedAtAsc(UUID serviceRequirementId);

    void deleteByServiceRequirementId(UUID serviceRequirementId);
}
