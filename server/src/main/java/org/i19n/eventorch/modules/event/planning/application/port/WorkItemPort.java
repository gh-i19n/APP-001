package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/** Application boundary for reading and persisting lifecycle-wide work items. */
public interface WorkItemPort {
    Optional<WorkItem> findByIdAndOrganizationId(UUID id, UUID organizationId);

    Optional<WorkItem> findByOrganizationIdAndContextTypeAndContextId(
        UUID organizationId,
        String contextType,
        UUID contextId
    );

    List<WorkItem> findByOrganizationIdAndEventIdAndAssignedToOrderByDueDateAscCreatedAtDesc(
        UUID organizationId,
        UUID eventId,
        UUID assignedTo
    );

    List<WorkItem> findByOrganizationIdAndEventIdAndContextTypeAndReportedBy(
        UUID organizationId,
        UUID eventId,
        String contextType,
        UUID reportedBy
    );

    /** Org-wide, unscoped to one event — backs the portfolio-level "my work" view. */
    List<WorkItem> findByOrganizationIdAndAssignedToOrderByDueDateAscCreatedAtDesc(
        UUID organizationId,
        UUID assignedTo
    );

    /** Org-wide counterpart to findByOrganizationIdAndEventIdAndContextTypeAndReportedBy. */
    List<WorkItem> findByOrganizationIdAndContextTypeAndReportedBy(
        UUID organizationId,
        String contextType,
        UUID reportedBy
    );

    List<WorkItem> findByOrganizationIdAndEventIdAndContextType(
        UUID organizationId,
        UUID eventId,
        String contextType
    );

    /** Finds all work projected beneath one parent, including completed history. */
    List<WorkItem> findByOrganizationIdAndEventIdAndParentContextTypeAndParentContextId(
        UUID organizationId,
        UUID eventId,
        String parentContextType,
        UUID parentContextId
    );

    List<WorkItem> findByOrganizationIdAndEventIdOrderByDueDateAscCreatedAtDesc(
        UUID organizationId,
        UUID eventId
    );

    List<WorkItem> findByOrganizationIdAndEventIdAndStageOrderByDueDateAscCreatedAtDesc(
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

    /** Deletes one responsibility or ad-hoc work item through the port boundary. */
    void deleteWorkItem(WorkItem workItem);

    WorkItem saveWorkItem(WorkItem workItem);
}
