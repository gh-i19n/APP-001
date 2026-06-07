package org.i19n.eventorch.modules.event.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.domain.BaseEntity;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "planning_issue_escalations", schema = "eventorch")
@Getter
@Setter
@NoArgsConstructor
public class PlanningIssueEscalation extends BaseEntity {

    @Column(name = "issue_id")
    private UUID issueId;

    @Column(name = "missing_field_id")
    private UUID missingFieldId;

    @Column(name = "plan_id")
    private UUID planId;

    @Column(name = "item_type", nullable = false, length = 20)
    private String itemType = "ISSUE";

    @Column(name = "escalation_schema_json", columnDefinition = "TEXT")
    private String escalationSchemaJson;

    @Column(nullable = false, length = 64)
    private String token;

    @Column(name = "client_name", length = 255)
    private String clientName;

    @Column(name = "client_email", length = 255)
    private String clientEmail;

    @Column(nullable = false, length = 12)
    private String status = "PENDING";

    @Column(name = "answer_json", columnDefinition = "TEXT")
    private String answerJson;

    @Column(name = "expires_at", nullable = false)
    private Instant expiresAt;

    @Column(name = "answered_at")
    private Instant answeredAt;

    @Column(name = "created_by", nullable = false)
    private UUID createdBy;

    @Column(name = "created_at", nullable = false)
    private Instant createdAt = Instant.now();

    public boolean isExpired() {
        return Instant.now().isAfter(expiresAt);
    }

    public boolean isPending() {
        return "PENDING".equals(status);
    }
}
