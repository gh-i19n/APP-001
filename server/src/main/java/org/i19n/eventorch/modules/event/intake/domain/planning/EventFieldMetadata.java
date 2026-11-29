package org.i19n.eventorch.modules.event.intake.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.shared.BaseEntity;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

@Entity
@Table(name = "event_field_metadata")
@Getter
@Setter
@NoArgsConstructor
public class EventFieldMetadata extends BaseEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(name = "field_path", nullable = false)
    private String fieldPath;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 24)
    private ValueSource source = ValueSource.AI_INFERENCE;

    @Enumerated(EnumType.STRING)
    @Column(name = "confirmation_status", nullable = false, length = 24)
    private ConfirmationStatus confirmationStatus = ConfirmationStatus.PROVISIONAL;

    @Column(precision = 5, scale = 2)
    private BigDecimal confidence;

    @Column(name = "source_brief_id")
    private UUID sourceBriefId;

    @Column(name = "source_evidence", columnDefinition = "TEXT")
    private String sourceEvidence;

    @Column(name = "authoring_origin", length = 32)
    private String authoringOrigin;

    @Column(name = "authoring_disposition", length = 32)
    private String authoringDisposition;

    @Column(name = "updated_by")
    private UUID updatedBy;

    @Column(name = "updated_at_meta")
    private Instant updatedAtMeta;

    public enum ValueSource {
        BRIEF_EXPLICIT,
        AI_INFERENCE,
        PLANNER_INPUT,
        CLIENT_INPUT,
        SYSTEM_DERIVED,
        IMPORTED
    }

    public enum ConfirmationStatus {
        CONFIRMED,
        PROVISIONAL,
        REQUIRES_CONFIRMATION,
        DISPUTED
    }
}
