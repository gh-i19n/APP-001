package org.i19n.eventorch.modules.event.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.domain.BaseEntity;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "planning_issue", schema = "eventorch")
@Getter
@Setter
@NoArgsConstructor
public class PlanningIssue extends BaseEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String question;

    @Column(columnDefinition = "TEXT")
    private String reason;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private PlanningIssueSeverity severity = PlanningIssueSeverity.MEDIUM;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private PlanningIssueStatus status = PlanningIssueStatus.OPEN;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private PlanningIssueSource source = PlanningIssueSource.AI_INFERRED;

    @Enumerated(EnumType.STRING)
    @Column(name = "owner_role", nullable = false, length = 16)
    private PlanningIssueOwnerRole ownerRole = PlanningIssueOwnerRole.PLANNER;

    @Column(name = "client_visible", nullable = false)
    private boolean clientVisible = false;

    @Column(name = "related_entity_type", length = 32)
    private String relatedEntityType;

    @Column(name = "related_entity_id", length = 255)
    private String relatedEntityId;

    @Column(name = "next_action", nullable = false, columnDefinition = "TEXT")
    private String nextAction = "Planner review required.";

    @Column(name = "resolution_outcome", nullable = false, length = 32)
    private String resolutionOutcome = "UNRESOLVED";

    @Column(name = "client_decision_json", columnDefinition = "TEXT")
    private String clientDecisionJson;

    @Column(name = "client_decided_at")
    private Instant clientDecidedAt;

    @Column(name = "planner_reviewed_at")
    private Instant plannerReviewedAt;

    @Column(name = "expected_answer_type", nullable = false, length = 32)
    private String expectedAnswerType = "FREE_TEXT_CONFIRMATION";

    @Column(name = "answer_schema_json", columnDefinition = "TEXT")
    private String answerSchemaJson;

    @Column(name = "affected_objects_json", columnDefinition = "TEXT")
    private String affectedObjectsJson;

    @Column(name = "readiness_weight", nullable = false)
    private int readinessWeight = 5;

    @Column(name = "resolution_strategy", nullable = false, length = 32)
    private String resolutionStrategy = "MANUAL_REVIEW_REQUIRED";

    @Column(name = "answer_json", columnDefinition = "TEXT")
    private String answerJson;

    @Column(name = "applied_patches_json", columnDefinition = "TEXT")
    private String appliedPatchesJson;

    @Column(name = "resolved_by", length = 255)
    private String resolvedBy;

    @Column(name = "resolved_at")
    private Instant resolvedAt;

    public enum PlanningIssueSeverity { LOW, MEDIUM, HIGH, CRITICAL }

    public enum PlanningIssueStatus {
        OPEN,
        ANSWERED,
        RESOLVED,
        DISMISSED,
        ESCALATED,
        REOPENED,
        CONVERTED_TO_SERVICE
    }

    public enum PlanningIssueSource { AI_INFERRED, SYSTEM_RULE, USER_CREATED, IMPORTED_FROM_TEMPLATE }

    public enum PlanningIssueOwnerRole { SYSTEM, PLANNER, CLIENT, PROVIDER }
}
