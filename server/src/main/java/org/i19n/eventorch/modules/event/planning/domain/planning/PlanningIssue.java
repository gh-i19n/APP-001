package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "planning_issue")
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

    @Column(name = "assigned_to")
    private UUID assignedTo;

    @Column(name = "assigned_by")
    private UUID assignedBy;

    @Column(name = "assigned_at")
    private Instant assignedAt;

    @Column(name = "due_date")
    private LocalDate dueDate;

    @Enumerated(EnumType.STRING)
    @Column(name = "resolution_mode", length = 16)
    private ResolutionMode resolutionMode;

    @Enumerated(EnumType.STRING)
    @Column(name = "resolution_item_type", length = 32)
    private ResolutionItemType resolutionItemType;

    @Enumerated(EnumType.STRING)
    @Column(name = "gap_type", length = 16)
    private GapType gapType;

    @Column(name = "field_path", length = 128)
    private String fieldPath;

    @Column(name = "proposed_value", columnDefinition = "TEXT")
    private String proposedValue;

    public enum PlanningIssueSeverity { LOW, MEDIUM, HIGH, CRITICAL }

    public enum PlanningIssueStatus {
        OPEN,
        ANSWERED,
        RESOLVED,
        DISMISSED,
        ESCALATED,
        REOPENED
    }

    public enum PlanningIssueSource { AI_INFERRED, SYSTEM_RULE, USER_CREATED, IMPORTED_FROM_TEMPLATE }

    /** The same Brief questions shown in the Concept decision queue. */
    public boolean isBriefClarification() {
        return source == PlanningIssueSource.SYSTEM_RULE
            || (source == PlanningIssueSource.AI_INFERRED
                && resolutionItemType == ResolutionItemType.CONFLICTING_INFORMATION);
    }

    public boolean isUnsettled() {
        return status != PlanningIssueStatus.RESOLVED
            && status != PlanningIssueStatus.DISMISSED;
    }
}
