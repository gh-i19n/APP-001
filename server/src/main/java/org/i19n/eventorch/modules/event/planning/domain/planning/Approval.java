package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "approvals")
@Getter
@Setter
@NoArgsConstructor
public class Approval extends BaseEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Enumerated(EnumType.STRING)
    @Column(name = "subject_type", nullable = false, length = 30)
    private ApprovalSubjectType subjectType;

    /** The ID of the entity being approved (ServiceRequirement, Budget, Proposal, etc.). */
    @Column(name = "subject_id")
    private UUID subjectId;

    @Column(nullable = false, length = 255)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ApprovalStatus status = ApprovalStatus.DRAFT;

    @Column(name = "requested_by", nullable = false)
    private UUID requestedBy;

    /** Secure token generated on send — used by the governance portal for tokenless client access. */
    @Column(unique = true, length = 64)
    private String token;

    /** Frozen JSON snapshot of the subject sent to the client for review context. */
    @Column(name = "snapshot_json", columnDefinition = "TEXT")
    private String snapshotJson;

    @Column(name = "recipient_contact_id")
    private UUID recipientContactId;

    @Column(name = "recipient_name", length = 255)
    private String recipientName;

    @Column(name = "recipient_email", length = 320)
    private String recipientEmail;

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Column(name = "expires_at")
    private Instant expiresAt;

    @Column(name = "sent_at")
    private Instant sentAt;

    @Column(name = "decided_at")
    private Instant decidedAt;

    @Column(name = "decision", length = 20)
    private String decision;

    @Column(name = "decision_comment", columnDefinition = "TEXT")
    private String decisionComment;

    /** Stable caller key prevents retries from sending duplicate Concept requests. */
    @Column(name = "client_request_key")
    private UUID clientRequestKey;

    public boolean isExpired(Instant now) {
        return expiresAt != null && expiresAt.isBefore(now);
    }

    public boolean isPending() {
        return status == ApprovalStatus.SENT;
    }
}
