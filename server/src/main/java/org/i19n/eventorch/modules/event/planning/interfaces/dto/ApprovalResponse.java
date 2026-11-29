package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.planning.ApprovalRecipient;
import org.i19n.eventorch.shared.util.time.ApplicationTime;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;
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
    Instant updatedAt,
    List<RecipientDto> recipients
) {
    public record RecipientDto(
        UUID id,
        UUID contactId,
        String name,
        String email,
        String decision,
        String decisionComment,
        Instant decidedAt,
        boolean isPrimary
    ) {
        public static RecipientDto from(ApprovalRecipient r) {
            return new RecipientDto(
                r.getId(), r.getContactId(), r.getName(), r.getEmail(),
                r.getDecision(), r.getDecisionComment(), r.getDecidedAt(), r.isPrimary());
        }
    }

    public static ApprovalResponse from(
        org.i19n.eventorch.modules.event.planning.domain.planning.Approval a
    ) {
        return from(a, List.of(), ApplicationTime.systemUtc().now());
    }

    public static ApprovalResponse from(
        org.i19n.eventorch.modules.event.planning.domain.planning.Approval a,
        List<ApprovalRecipient> recipients
    ) {
        return from(a, recipients, ApplicationTime.systemUtc().now());
    }

    public static ApprovalResponse from(
        org.i19n.eventorch.modules.event.planning.domain.planning.Approval a,
        List<ApprovalRecipient> recipients,
        Instant now
    ) {
        return new ApprovalResponse(
            a.getId(), a.getEventId(), a.getSubjectType(), a.getSubjectId(),
            a.getTitle(), a.getDescription(),
            a.getStatus() == ApprovalStatus.SENT && a.isExpired(now)
                ? ApprovalStatus.EXPIRED
                : a.getStatus(),
            a.getRequestedBy(),
            a.getRecipientContactId(), a.getRecipientName(), a.getRecipientEmail(),
            a.getDueDate(), a.getExpiresAt(), a.getSentAt(), a.getDecidedAt(),
            a.getDecision(), a.getDecisionComment(), a.getSnapshotJson(),
            a.getCreatedAt(), a.getUpdatedAt(),
            recipients.stream().map(RecipientDto::from).toList());
    }
}
