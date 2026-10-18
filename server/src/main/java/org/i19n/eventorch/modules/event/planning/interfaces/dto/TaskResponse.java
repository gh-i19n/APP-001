package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/** Maps the shared Task aggregate into its transport-safe HTTP shape. */
public record TaskResponse(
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
    String blockedReason,
    String priority,
    UUID assignedTo,
    UUID assignedPackageMemberId,
    UUID reportedBy,
    LocalDate dueDate,
    boolean overdue,
    boolean deadlineStatusAvailable,
    Instant completedAt,
    Instant createdAt,
    Instant updatedAt,
    long version
) {
    /** Maps overdue state only when the owning event's local date is known. */
    public static TaskResponse from(Task item, LocalDate eventToday) {
        return new TaskResponse(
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
            item.getBlockedReason(),
            item.getPriority(),
            item.getAssignedTo(),
            item.getAssignedPackageMemberId(),
            item.getReportedBy(),
            item.getDueDate(),
            item.getDueDate() != null
                && eventToday != null
                && !"DONE".equals(item.getStatus())
                && !"CANCELLED".equals(item.getStatus())
                && item.getDueDate().isBefore(eventToday),
            eventToday != null,
            item.getCompletedAt(),
            item.getCreatedAt(),
            item.getUpdatedAt(),
            item.getVersion()
        );
    }
}
