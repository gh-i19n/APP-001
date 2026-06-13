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
import java.util.UUID;

@Entity
@Table(name = "plan_patch", schema = "eventorch")
@Getter
@Setter
@NoArgsConstructor
public class PlanPatch extends BaseEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "issue_id")
    private UUID issueId;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 32)
    private PatchOperation operation;

    @Column(name = "target_type", nullable = false, length = 32)
    private String targetType;

    @Column(name = "target_id", length = 255)
    private String targetId;

    @Column(name = "patch_json", nullable = false, columnDefinition = "TEXT")
    private String patchJson;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 12)
    private PatchStatus status = PatchStatus.GENERATED;

    @Column(name = "failure_reason", columnDefinition = "TEXT")
    private String failureReason;

    @Column(name = "applied_at")
    private Instant appliedAt;

    @Column(name = "batch_id")
    private UUID batchId;

    public enum PatchOperation {
        UPDATE_SERVICE, ADD_SERVICE, REMOVE_SERVICE,
        UPDATE_RISK, ADD_RISK,
        UPDATE_DEPENDENCY, ADD_DEPENDENCY,
        ADD_ACTIVITY, UPDATE_ACTIVITY,
        UPDATE_BRIEF_FIELD, UPDATE_READINESS_CRITERIA,
        MARK_NOT_APPLICABLE
    }

    public enum PatchStatus {
        GENERATED, VALIDATED, APPLIED, FAILED, REJECTED
    }
}
