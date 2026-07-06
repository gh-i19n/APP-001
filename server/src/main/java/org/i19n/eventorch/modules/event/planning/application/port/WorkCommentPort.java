package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkComment;

import java.util.List;
import java.util.UUID;

public interface WorkCommentPort {
    List<WorkComment> findByOrganizationIdAndConversationIdOrderByCreatedAtAsc(
        UUID organizationId,
        UUID conversationId
    );

    WorkComment saveComment(WorkComment comment);
}
