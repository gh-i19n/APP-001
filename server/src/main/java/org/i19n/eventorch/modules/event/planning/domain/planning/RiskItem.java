package org.i19n.eventorch.modules.event.planning.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Version;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.RiskStatus;
import org.i19n.eventorch.shared.BaseEntity;

import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "risk_items")
@Getter
@Setter
@NoArgsConstructor
public class RiskItem extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "plan_id", nullable = false)
    private UUID planId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String risk;

    @Column(length = 160)
    private String headline;

    @Column(name = "risk_code", length = 120)
    private String riskCode;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Priority likelihood = Priority.MEDIUM;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Priority impact = Priority.MEDIUM;

    @Column(columnDefinition = "TEXT")
    private String mitigation;

    @Column(name = "linked_service_ids_json", columnDefinition = "TEXT")
    private String linkedServiceIdsJson;

    @Column(nullable = false, length = 20)
    private String phase;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private RiskStatus status = RiskStatus.ACTIVE;

    @Column(name = "source_kind", length = 40)
    private String sourceKind;

    @Column(name = "source_key", length = 240)
    private String sourceKey;

    @Column(name = "source_id")
    private UUID sourceId;

    @Column(name = "affected_package_id")
    private UUID affectedPackageId;

    @Column(name = "owner_user_id")
    private UUID ownerUserId;

    @Column(columnDefinition = "TEXT")
    private String evidence;

    @Column(name = "trigger_condition", columnDefinition = "TEXT")
    private String triggerCondition;

    @Column(name = "review_due_date")
    private LocalDate reviewDueDate;

    @Column(name = "decision_reason", columnDefinition = "TEXT")
    private String decisionReason;

    @Column(length = 10)
    private String confidence;

    @Column(name = "source_fingerprint", length = 64)
    private String sourceFingerprint;

    @Column(name = "last_observed_at")
    private Instant lastObservedAt;
}
