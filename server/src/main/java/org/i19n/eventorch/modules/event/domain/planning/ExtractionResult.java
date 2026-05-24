package org.i19n.eventorch.modules.event.domain.planning;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.domain.enums.EventPlanStatus;
import org.i19n.eventorch.shared.domain.BaseEntity;

import java.math.BigDecimal;
import java.util.UUID;

@Entity
@Table(name = "extraction_results")
@Getter
@Setter
@NoArgsConstructor
public class ExtractionResult extends BaseEntity {

    @Column(name = "brief_id", nullable = false)
    private UUID briefId;

    @Column(name = "raw_ai_response", columnDefinition = "TEXT")
    private String rawAiResponse;

    @Column(name = "parsed_json", columnDefinition = "TEXT")
    private String parsedJson;

    @Column(precision = 5, scale = 4)
    private BigDecimal confidence;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 30)
    private EventPlanStatus status = EventPlanStatus.EXTRACTION_PENDING;
}
