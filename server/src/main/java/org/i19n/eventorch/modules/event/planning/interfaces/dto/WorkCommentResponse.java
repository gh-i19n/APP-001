package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkComment;

import java.time.Instant;
import java.util.UUID;

public record WorkCommentResponse(
    UUID id,
    UUID eventId,
    UUID conversationId,
    UUID authorId,
    String body,
    Instant createdAt,
    Instant updatedAt
) {
    public static WorkCommentResponse from(WorkComment comment) {
        return new WorkCommentResponse(
            comment.getId(),
            comment.getEventId(),
            comment.getConversationId(),
            comment.getAuthorId(),
            comment.getBody(),
            comment.getCreatedAt(),
            comment.getUpdatedAt()
        );
    }
}
