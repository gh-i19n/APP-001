package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkComment;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WorkCommentPort {
    List<WorkComment> findByOrganizationIdAndConversationIdOrderByCreatedAtAsc(
        UUID organizationId,
        UUID conversationId
    );

    WorkComment saveComment(WorkComment comment);

    /** Returns the package discussion newest-first for the control-centre feed. */
    List<WorkComment> findTop200ByOrganizationIdAndEventIdAndDeliveryPackageIdOrderByCreatedAtDesc(
        UUID organizationId,
        UUID eventId,
        UUID deliveryPackageId
    );

    /** Finds one comment inside its package boundary for safe edit/delete. */
    Optional<WorkComment> findByIdAndOrganizationIdAndDeliveryPackageId(
        UUID id,
        UUID organizationId,
        UUID deliveryPackageId
    );
}
