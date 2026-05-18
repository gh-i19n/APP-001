package org.i19n.eventorch.modules.event.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.domain.enums.ServiceStatus;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;
import org.i19n.eventorch.modules.event.domain.exception.CannotAcceptWithoutProviderException;
import org.i19n.eventorch.modules.event.domain.exception.InvalidTransitionException;
import org.i19n.eventorch.modules.event.domain.stateMachine.ServiceStatusStateMachine;
import org.i19n.eventorch.shared.domain.TenantAwareEntity;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "services")
@Getter
@Setter
@NoArgsConstructor
public class Service extends TenantAwareEntity {

    @Column(name = "event_id", nullable = false)
    private UUID eventId;

    @Column(nullable = false, length = 20)
    private String code;

    @Column(nullable = false, length = 255)
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ServiceTiming timing = ServiceTiming.EVENT_DAY;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private ServiceStatus status = ServiceStatus.NOT_ASSIGNED;

    @Column(name = "provider_id")
    private UUID providerId;

    @Column(name = "provider_name", length = 255)
    private String providerName;

    @Column(name = "budget_planned", precision = 12, scale = 2)
    private BigDecimal budgetPlanned;

    @Column(name = "budget_actual", precision = 12, scale = 2)
    private BigDecimal budgetActual = BigDecimal.ZERO;

    @Column(name = "schedule_start")
    private LocalDate scheduleStart;

    @Column(name = "schedule_end")
    private LocalDate scheduleEnd;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(name = "created_by", nullable = false)
    private UUID createdBy;

    public void transitionStatus(ServiceStatus target, ServiceStatusStateMachine machine) {
        if (!machine.isValidTransition(this.status, target)) {
            throw new InvalidTransitionException(
                "Cannot transition service from " + this.status + " to " + target
                    + ". Allowed: " + machine.allowedList(this.status));
        }
        this.status = target;
    }

    /**
     * Provider accepted the invitation — move NOT_ASSIGNED → ASSIGNED.
     * The provider attachment is preserved.
     */
    public void acceptProvider(ServiceStatusStateMachine machine) {
        if (providerId == null) {
            throw new CannotAcceptWithoutProviderException(getId());
        }
        transitionStatus(ServiceStatus.ASSIGNED, machine);
    }

    /**
     * Provider declined the invitation — detach the provider entirely.
     * Status stays where it is (typically NOT_ASSIGNED).
     */
    public void declineProvider() {
        this.providerId = null;
        this.providerName = null;
    }
}
