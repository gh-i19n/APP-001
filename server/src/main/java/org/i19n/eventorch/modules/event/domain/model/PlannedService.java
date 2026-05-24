package org.i19n.eventorch.modules.event.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;
import org.i19n.eventorch.shared.domain.TenantAwareEntity;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "planned_services")
@Getter
@Setter
@NoArgsConstructor
public class PlannedService extends TenantAwareEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(nullable = false, length = 20)
    private String code;

    @Column(nullable = false, length = 255)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ServiceTiming timing = ServiceTiming.EVENT_DAY;

    @Column(name = "budget_planned", precision = 12, scale = 2)
    private BigDecimal budgetPlanned;

    @Column(name = "schedule_start")
    private LocalDate scheduleStart;

    @Column(name = "schedule_end")
    private LocalDate scheduleEnd;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "created_by", nullable = false)
    private UUID createdBy;
}
