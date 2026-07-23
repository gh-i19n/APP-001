package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** Maps the shared WorkItem aggregate into its transport-safe HTTP shape. */
public record WorkItemResponse(
    UUID id,
    UUID eventId,
    UUID conversationId,
    String contextType,
    UUID contextId,
    String parentContextType,
    UUID parentContextId,
    String itemType,
    String sourceType,
    String suggestedOwnerRole,
    String stage,
    String title,
    String description,
    String status,
    String priority,
    UUID assignedTo,
    UUID reportedBy,
    LocalDate dueDate,
    Instant completedAt,
    Instant createdAt,
    Instant updatedAt,
    long version
) {
    /** Copies persisted work-item state without exposing the JPA entity itself. */
    public static WorkItemResponse from(WorkItem item) {
        return new WorkItemResponse(
            item.getId(),
            item.getEventId(),
            item.getConversationId(),
            item.getContextType(),
            item.getContextId(),
            item.getParentContextType(),
            item.getParentContextId(),
            item.getItemType(),
            item.getSourceType(),
            item.getSuggestedOwnerRole(),
            item.getStage(),
            item.getTitle(),
            item.getDescription(),
            item.getStatus(),
            item.getPriority(),
            item.getAssignedTo(),
            item.getReportedBy(),
            item.getDueDate(),
            item.getCompletedAt(),
            item.getCreatedAt(),
            item.getUpdatedAt(),
            item.getVersion()
        );
    }
}
