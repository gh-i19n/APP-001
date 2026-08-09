package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.TaskPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

/** Spring Data adapter that implements the application Task port. */
public interface TaskRepository extends JpaRepository<Task, UUID>, TaskPort {
    /** Adapts the application port's explicit delete name to Spring Data. */
    @Override
    default void deleteTask(Task task) {
        delete(task);
    }

    /** Adapts the application port's explicit save name to Spring Data. */
    @Override
    default Task saveTask(Task task) {
        return save(task);
    }
}
