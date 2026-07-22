package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.collaboration.PortfolioWorkService;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Same shape as {@link WorkItemResponse}, plus the owning event's
 * name/slug/status — kept as a separate record rather than widening
 * WorkItemResponse, since every per-event endpoint using that DTO has no
 * reason to carry event identity on each row.
 */
public record OrgWorkItemResponse(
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
    String priority,
    UUID assignedTo,
    UUID reportedBy,
    LocalDate dueDate,
    Instant completedAt,
    Instant createdAt,
    Instant updatedAt,
    long version
) {
    public static OrgWorkItemResponse from(PortfolioWorkService.MyWorkItem enriched) {
        var item = enriched.workItem();
        return new OrgWorkItemResponse(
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
