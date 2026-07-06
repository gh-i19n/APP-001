package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.WorkItemPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface WorkItemRepository extends JpaRepository<WorkItem, UUID>, WorkItemPort {
    @Override
    default WorkItem saveWorkItem(WorkItem workItem) {
        return save(workItem);
    }
}
