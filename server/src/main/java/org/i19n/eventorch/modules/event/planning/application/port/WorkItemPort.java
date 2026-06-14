package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WorkItemPort {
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

    WorkItem saveWorkItem(WorkItem workItem);
}
