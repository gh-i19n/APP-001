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

import java.util.UUID;

@Entity
@Table(name = "open_item_service_conversions", schema = "eventorch")
@Getter
@Setter
@NoArgsConstructor
public class OpenItemServiceConversion extends BaseEntity {

    @Column(name = "plan_id", nullable = false)
    private UUID planId;

    @Enumerated(EnumType.STRING)
    @Column(name = "source_type", nullable = false, length = 32)
    private SourceType sourceType;

    @Column(name = "source_id", nullable = false)
    private UUID sourceId;

    @Column(name = "source_question", columnDefinition = "TEXT")
    private String sourceQuestion;

    @Column(name = "source_answer", nullable = false, columnDefinition = "TEXT")
    private String sourceAnswer;

    @Enumerated(EnumType.STRING)
    @Column(name = "conversion_mode", length = 16)
    private ConversionMode conversionMode;

    @Column(name = "service_requirement_id")
    private UUID serviceRequirementId;

    @Enumerated(EnumType.STRING)
    @Column(name = "target_type", nullable = false, length = 32)
    private TargetType targetType = TargetType.SERVICE_REQUIREMENT;

    @Column(name = "constraint_entry_id")
    private UUID constraintEntryId;

    @Column(name = "risk_item_id")
    private UUID riskItemId;

    @Column(name = "converted_by", nullable = false)
    private UUID convertedBy;

    public enum SourceType {
        PLANNING_ISSUE,
        MISSING_FIELD
    }

    public enum ConversionMode {
        NEW_SERVICE,
        EXISTING_SERVICE
    }

    public enum TargetType {
        SERVICE_REQUIREMENT,
        CONSTRAINT,
        RISK
    }
}
