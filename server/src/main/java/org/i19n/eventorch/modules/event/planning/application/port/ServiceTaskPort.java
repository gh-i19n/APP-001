package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceTask;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ServiceTaskPort {
    List<ServiceTask> findTasksByServiceRequirementId(UUID serviceRequirementId);

    Optional<ServiceTask> findServiceTaskById(UUID id);

    ServiceTask saveServiceTask(ServiceTask task);
}

