package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Application boundary for reading and persisting lifecycle-wide coordination tasks. */
public interface TaskPort {
    Optional<Task> findByIdAndOrganizationId(UUID id, UUID organizationId);

    Optional<Task> findByOrganizationIdAndContextTypeAndContextId(
        UUID organizationId,
        String contextType,
        UUID contextId
    );

    List<Task> findByOrganizationIdAndEventIdAndAssignedToOrderByDueDateAscCreatedAtDesc(
        UUID organizationId,
        UUID eventId,
        UUID assignedTo
    );

    List<Task> findByOrganizationIdAndEventIdAndContextTypeAndReportedBy(
        UUID organizationId,
        UUID eventId,
        String contextType,
        UUID reportedBy
    );

    /** Org-wide, unscoped to one event — backs the portfolio-level "my work" view. */
    List<Task> findByOrganizationIdAndAssignedToOrderByDueDateAscCreatedAtDesc(
        UUID organizationId,
        UUID assignedTo
    );

    /** Org-wide counterpart to findByOrganizationIdAndEventIdAndContextTypeAndReportedBy. */
    List<Task> findByOrganizationIdAndContextTypeAndReportedBy(
        UUID organizationId,
        String contextType,
        UUID reportedBy
    );

    List<Task> findByOrganizationIdAndEventIdAndContextType(
        UUID organizationId,
        UUID eventId,
        String contextType
    );

    /** Finds all work projected beneath one parent, including completed history. */
    List<Task> findByOrganizationIdAndEventIdAndParentContextTypeAndParentContextId(
        UUID organizationId,
        UUID eventId,
        String parentContextType,
        UUID parentContextId
    );

    List<Task> findByOrganizationIdAndEventIdOrderByDueDateAscCreatedAtDesc(
        UUID organizationId,
        UUID eventId
    );

    List<Task> findByOrganizationIdAndEventIdAndStageOrderByDueDateAscCreatedAtDesc(
        UUID organizationId,
        UUID eventId,
        String stage
    );

    /** Removes regenerated projections for one context without touching ad-hoc work. */
    void deleteByOrganizationIdAndEventIdAndContextType(
        UUID organizationId,
        UUID eventId,
        String contextType
    );

    /** Deletes one coordination or ad-hoc task through the port boundary. */
    void deleteTask(Task task);

    Task saveTask(Task task);
}
