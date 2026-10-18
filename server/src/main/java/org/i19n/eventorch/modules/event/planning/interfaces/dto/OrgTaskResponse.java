package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.collaboration.PortfolioWorkService;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Same shape as {@link TaskResponse}, plus the owning event's
 * name/slug/status — kept as a separate record rather than widening
 * TaskResponse, since every per-event endpoint using that DTO has no
 * reason to carry event identity on each row.
 */
public record OrgTaskResponse(
    UUID id,
    UUID eventId,
    String eventName,
    String eventSlug,
    String eventStatus,
    UUID conversationId,
    String contextType,
    UUID contextId,
    String parentContextType,
    UUID parentContextId,
    String itemType,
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
    public static OrgTaskResponse from(PortfolioWorkService.MyTask enriched) {
        var item = enriched.task();
        return new OrgTaskResponse(
            item.getId(),
            item.getEventId(),
            enriched.eventName(),
            enriched.eventSlug(),
            enriched.eventStatus() != null ? enriched.eventStatus().name() : null,
            item.getConversationId(),
            item.getContextType(),
            item.getContextId(),
            item.getParentContextType(),
            item.getParentContextId(),
            item.getItemType(),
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
                && enriched.eventToday() != null
                && !"DONE".equals(item.getStatus())
                && !"CANCELLED".equals(item.getStatus())
                && item.getDueDate().isBefore(enriched.eventToday()),
            enriched.eventToday() != null,
            item.getCompletedAt(),
            item.getCreatedAt(),
            item.getUpdatedAt(),
            item.getVersion()
        );
    }
}
