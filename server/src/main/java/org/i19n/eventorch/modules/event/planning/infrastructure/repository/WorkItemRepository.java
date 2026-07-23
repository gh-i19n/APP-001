package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.WorkItemPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

/** Spring Data adapter that implements the application WorkItem port. */
public interface WorkItemRepository extends JpaRepository<WorkItem, UUID>, WorkItemPort {
    /** Adapts the application port's explicit delete name to Spring Data. */
    @Override
    default void deleteWorkItem(WorkItem workItem) {
        delete(workItem);
    }

    /** Adapts the application port's explicit save name to Spring Data. */
    @Override
    default WorkItem saveWorkItem(WorkItem workItem) {
        return save(workItem);
    }
}
