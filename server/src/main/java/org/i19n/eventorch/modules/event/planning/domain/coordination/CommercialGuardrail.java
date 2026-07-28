package org.i19n.eventorch.modules.event.planning.domain.coordination;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialGuardrailStatus;
import org.i19n.eventorch.shared.BaseEntity;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

/**
 * Captures the client's Concept-stage commercial boundary without pretending
 * that detailed supplier costs are already known before Coordination.
 */
@Entity
@Table(name = "commercial_guardrails")
@Getter
@Setter
@NoArgsConstructor
public class CommercialGuardrail extends BaseEntity {

    @Version
    @Column(nullable = false)
    private long version;

    @Column(name = "event_id", nullable = false, unique = true)
    private UUID eventId;

    @Column(nullable = false, length = 10)
    private String currency;

    @Column(name = "target_amount", precision = 20, scale = 2)
    private BigDecimal targetAmount;

    @Column(name = "ceiling_amount", nullable = false, precision = 20, scale = 2)
    private BigDecimal ceilingAmount;

    @Column(columnDefinition = "TEXT")
    private String assumptions;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private CommercialGuardrailStatus status = CommercialGuardrailStatus.DRAFT;

    @Column(name = "confirmed_at")
    private Instant confirmedAt;
}

