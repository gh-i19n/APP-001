package org.i19n.eventorch.modules.event.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Embedded;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.domain.enums.BlockPropagation;
import org.i19n.eventorch.modules.event.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.exception.InvalidScheduleException;
import org.i19n.eventorch.modules.event.domain.exception.InvalidTransitionException;
import org.i19n.eventorch.modules.event.domain.stateMachine.EventLifecycleStateMachine;
import org.i19n.eventorch.shared.domain.TenantAwareEntity;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

@Entity
@Table(name = "events")
@Getter
@Setter
@NoArgsConstructor
public class Event extends TenantAwareEntity {

    @Column(nullable = false)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Embedded
    private EventBrief brief = EventBrief.empty();

    @Enumerated(EnumType.STRING)
    @Column(name = "event_type", nullable = false, length = 30)
    private EventType eventType = EventType.CORPORATE_EVENT;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private EventStatus status = EventStatus.PLANNING;

    @Enumerated(EnumType.STRING)
    @Column(name = "block_propagation", nullable = false, length = 10)
    private BlockPropagation blockPropagation = BlockPropagation.SOFT;

    @Column(name = "venue_name")
    private String venueName;

    @Column(name = "venue_address", columnDefinition = "TEXT")
    private String venueAddress;

    @Column(nullable = false, length = 50)
    private String timezone = "UTC";

    @Column(name = "start_date")
    private LocalDate startDate;

    @Column(name = "end_date")
    private LocalDate endDate;

    @Column(name = "attendee_count")
    private Integer attendeeCount;

    @Column(name = "planning_budget", precision = 12, scale = 2)
    private BigDecimal planningBudget;

    @Column(name = "total_services", nullable = false)
    private int totalServices = 0;

    @Column(name = "completed_services", nullable = false)
    private int completedServices = 0;

    @Column(name = "blocked_services", nullable = false)
    private int blockedServices = 0;

    @Column(name = "planner_approved_at")
    private Instant plannerApprovedAt;

    @Column(name = "planning_budget_override_acknowledged", nullable = false)
    private boolean planningBudgetOverrideAcknowledged = false;

    @Column(name = "corporate_client")
    private String corporateClient;

    @Column(name = "lead_planner_name")
    private String leadPlannerName;

    @Column(name = "lead_planner_id")
    private UUID leadPlannerId;

    @Column(name = "planning_team_json", columnDefinition = "TEXT")
    private String planningTeamJson;

    @Column(name = "client_contacts_json", columnDefinition = "TEXT")
    private String clientContactsJson;

    @Column(name = "planning_deadline")
    private LocalDate planningDeadline;

    @Column(name = "planning_currency", length = 3)
    private String planningCurrency;

    @Column(name = "created_by", nullable = false)
    private UUID createdBy;

    @Column(nullable = false, length = 150)
    private String slug;

    @Column(name = "event_code", nullable = false, length = 14)
    private String eventCode;

    @Version
    private Long version;

    // ---- domain behaviour ----

    /** Whether the blueprint is locked against structural changes (stage >= COORDINATION). */
    public boolean isGraphLocked() {
        return status == EventStatus.COORDINATION
            || status == EventStatus.EXECUTION;
    }

    /** Enforce the event lifecycle state machine; throws if invalid. */
    public void transitionStatus(EventStatus target, EventLifecycleStateMachine machine) {
        if (!machine.isValidTransition(this.status, target)) {
            throw new InvalidTransitionException(
                "Cannot transition event from " + this.status + " to " + target
                    + ". Allowed: " + machine.allowedList(this.status));
        }
        this.status = target;
    }

    public void applyBrief(
        String rawText,
        String eventName,
        EventType eventType,
        LocalDate startDate,
        LocalDate endDate,
        String venueName,
        String venueAddress,
        Integer attendeeCount,
        BigDecimal planningBudget
    ) {
        if (rawText != null && !rawText.isBlank()) {
            this.brief = EventBrief.fromRawText(rawText);
        }
        if (eventName != null && !eventName.isBlank()) {
            this.name = eventName.trim();
            this.slug = generateSlug(this.name, this.getId());
            this.eventCode = generateEventCode(this.name, this.getId());
        }
        if (eventType != null) this.eventType = eventType;
        if (startDate != null) this.startDate = startDate;
        if (endDate != null) this.endDate = endDate;
        if (venueName != null && !venueName.isBlank()) this.venueName = venueName.trim();
        if (venueAddress != null && !venueAddress.isBlank()) this.venueAddress = venueAddress.trim();
        if (attendeeCount != null) this.attendeeCount = attendeeCount;
        if (planningBudget != null) this.planningBudget = planningBudget;
    }

    /**
     * A service's schedule (any of its bounds) must lie within the event's date range.
     * Null bounds on either side mean "not enforced for that bound".
     */
    public void assertCanScheduleService(LocalDate scheduleStart, LocalDate scheduleEnd) {
        if (scheduleStart != null && scheduleEnd != null && scheduleStart.isAfter(scheduleEnd)) {
            throw new InvalidScheduleException(
                "Service schedule start (" + scheduleStart + ") cannot be after end (" + scheduleEnd + ").");
        }
        if (this.startDate == null) {
            return;
        }
        String range = this.startDate + (this.endDate != null ? " to " + this.endDate : " onwards");
        if (scheduleStart != null && scheduleStart.isBefore(this.startDate)) {
            throw new InvalidScheduleException(
                "Service schedule (" + scheduleStart + ") must be within event dates (" + range + ").");
        }
        if (this.endDate != null) {
            if (scheduleStart != null && scheduleStart.isAfter(this.endDate)) {
                throw new InvalidScheduleException(
                    "Service schedule (" + scheduleStart + ") must be within event dates (" + range + ").");
            }
            if (scheduleEnd != null && scheduleEnd.isAfter(this.endDate)) {
                throw new InvalidScheduleException(
                    "Service schedule end (" + scheduleEnd + ") must be within event dates (" + range + ").");
            }
        }
    }

    private static String generateSlug(String name, UUID id) {
        String base = name.toLowerCase()
            .replaceAll("[^a-z0-9\\s-]", "")
            .trim()
            .replaceAll("\\s+", "-")
            .replaceAll("-+", "-")
            .replaceAll("^-|-$", "");
        if (base.isEmpty()) base = "event";
        if (base.length() > 80) base = base.substring(0, 80).replaceAll("-$", "");
        String suffix = id.toString().replace("-", "").substring(0, 6).toLowerCase();
        return base + "-" + suffix;
    }

    private static String generateEventCode(String name, UUID id) {
        String alpha = name.toUpperCase().replaceAll("[^A-Z]", "");
        String prefix = alpha.isEmpty() ? "EVNT"
            : alpha.length() >= 4 ? alpha.substring(0, 4)
            : (alpha + "XXXX").substring(0, 4);
        String idHex = id.toString().replace("-", "").toUpperCase();
        return prefix + "-" + idHex.substring(0, 4);
    }

}
