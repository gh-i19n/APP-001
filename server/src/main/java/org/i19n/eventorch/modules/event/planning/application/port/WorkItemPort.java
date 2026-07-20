package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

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

    List<WorkItem> findByOrganizationIdAndEventIdAndContextType(
        UUID organizationId,
        UUID eventId,
        String contextType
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

    WorkItem saveWorkItem(WorkItem workItem);
}
