package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

public record ApprovalResponse(
    UUID id,
    UUID eventId,
    ApprovalSubjectType subjectType,
    UUID subjectId,
    String title,
    String description,
    ApprovalStatus status,
    UUID requestedBy,
    UUID recipientContactId,
    String recipientName,
    String recipientEmail,
    LocalDate dueDate,
    Instant expiresAt,
    Instant sentAt,
    Instant decidedAt,
    String decision,
    String decisionComment,
    String snapshotJson,
    Instant createdAt,
    Instant updatedAt
) {
    public static ApprovalResponse from(
        org.i19n.eventorch.modules.event.planning.domain.planning.Approval a
    ) {
        return new ApprovalResponse(
            a.getId(), a.getEventId(), a.getSubjectType(), a.getSubjectId(),
            a.getTitle(), a.getDescription(), a.getStatus(), a.getRequestedBy(),
            a.getRecipientContactId(), a.getRecipientName(), a.getRecipientEmail(),
            a.getDueDate(), a.getExpiresAt(), a.getSentAt(), a.getDecidedAt(),
            a.getDecision(), a.getDecisionComment(), a.getSnapshotJson(),
            a.getCreatedAt(), a.getUpdatedAt());
    }
}
