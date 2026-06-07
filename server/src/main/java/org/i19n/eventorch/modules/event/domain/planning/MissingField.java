package org.i19n.eventorch.modules.event.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.domain.enums.MissingFieldSeverity;
import org.i19n.eventorch.modules.event.domain.enums.PhaseScope;
import org.i19n.eventorch.shared.domain.BaseEntity;

import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "missing_fields")
@Getter
@Setter
@NoArgsConstructor
public class MissingField extends BaseEntity {

    @Column(name = "plan_id", nullable = false)
    private UUID planId;

    @Column(name = "field_path", nullable = false, length = 255)
    private String fieldPath;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private PhaseScope phase = PhaseScope.PLANNING;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private MissingFieldSeverity severity = MissingFieldSeverity.MEDIUM;

    @Column(columnDefinition = "TEXT")
    private String question;

    @Column(name = "linked_service_ids_json", columnDefinition = "TEXT")
    private String linkedServiceIdsJson;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private MissingFieldStatus status = MissingFieldStatus.OPEN;

    @Column(name = "resolved_value", columnDefinition = "TEXT")
    private String resolvedValue;

    @Column(name = "assigned_to")
    private UUID assignedTo;

    @Column(name = "assigned_by")
    private UUID assignedBy;

    @Column(name = "assigned_at")
    private Instant assignedAt;

    public enum MissingFieldStatus {
        OPEN,
        RESOLVED,
        DISMISSED,
        ESCALATED
    }
}
