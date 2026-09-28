package org.i19n.eventorch.modules.event.planning.domain.model;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.EnumType;
import jakarta.persistence.Enumerated;
import jakarta.persistence.Table;
import jakarta.persistence.Version;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;
import org.i19n.eventorch.modules.event.planning.domain.enums.BlockPropagation;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventPhase;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStage;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;
import org.i19n.eventorch.modules.event.planning.domain.enums.PhaseStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.StageStatus;
import org.i19n.eventorch.modules.event.planning.domain.exception.InvalidScheduleException;
import org.i19n.eventorch.modules.event.planning.domain.exception.InvalidTransitionException;
import org.i19n.eventorch.modules.event.planning.domain.stateMachine.EventLifecycleStateMachine;
import org.i19n.eventorch.shared.TenantAwareEntity;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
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

    @Column(nullable = true, length = 50)
    private String timezone;

    /** Null means the event's local timezone is not known yet. */
    public void setTimezone(String timezone) {
        if (timezone == null || timezone.isBlank()) {
            this.timezone = null;
            return;
        }
        try {
            this.timezone = ZoneId.of(timezone.strip()).getId();
        } catch (RuntimeException exception) {
            throw new IllegalArgumentException("Choose a valid IANA timezone.", exception);
        }
    }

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

    /**
     * When the client approved the concept and its baseline locked. Non-null =
     * the concept is a controlled baseline: in-place edits to the Understanding
     * of the Brief are blocked until an explicit reopen-for-amendment clears
     * this, and re-approval sets it again. Equivalent to "the current concept
     * is client-approved and not reopened".
     */
    @Column(name = "concept_locked_at")
    private Instant conceptLockedAt;

    @Column(name = "planning_budget_override_acknowledged", nullable = false)
    private boolean planningBudgetOverrideAcknowledged = false;

    @Column(name = "created_from_brief", nullable = false)
    private boolean createdFromBrief = false;

    @Column(name = "corporate_client")
    private String corporateClient;

    @Column(name = "lead_planner_name")
    private String leadPlannerName;

    @Column(name = "lead_planner_id")
    private UUID leadPlannerId;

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

    // ---- per-phase states (primary source of truth) ----

    @Enumerated(EnumType.STRING)
    @Column(name = "planning_phase_status", nullable = false, length = 20)
    private PhaseStatus planningPhaseStatus = PhaseStatus.INACTIVE;

    @Enumerated(EnumType.STRING)
    @Column(name = "promotion_phase_status", nullable = false, length = 20)
    private PhaseStatus promotionPhaseStatus = PhaseStatus.INACTIVE;

    @Enumerated(EnumType.STRING)
    @Column(name = "coordination_phase_status", nullable = false, length = 20)
    private PhaseStatus coordinationPhaseStatus = PhaseStatus.INACTIVE;

    @Enumerated(EnumType.STRING)
    @Column(name = "event_day_phase_status", nullable = false, length = 20)
    private PhaseStatus eventDayPhaseStatus = PhaseStatus.INACTIVE;

    @Enumerated(EnumType.STRING)
    @Column(name = "post_event_phase_status", nullable = false, length = 20)
    private PhaseStatus postEventPhaseStatus = PhaseStatus.INACTIVE;

    // ---- 5C lifecycle stage states (ADR-014, source of truth) ----

    @Enumerated(EnumType.STRING)
    @Column(name = "concept_stage_status", nullable = false, length = 20)
    private StageStatus conceptStageStatus = StageStatus.NOT_STARTED;

    @Enumerated(EnumType.STRING)
    @Column(name = "coordination_stage_status", nullable = false, length = 20)
    private StageStatus coordinationStageStatus = StageStatus.NOT_STARTED;

    @Enumerated(EnumType.STRING)
    @Column(name = "control_stage_status", nullable = false, length = 20)
    private StageStatus controlStageStatus = StageStatus.NOT_STARTED;

    @Enumerated(EnumType.STRING)
    @Column(name = "culmination_stage_status", nullable = false, length = 20)
    private StageStatus culminationStageStatus = StageStatus.NOT_STARTED;

    @Enumerated(EnumType.STRING)
    @Column(name = "closeout_stage_status", nullable = false, length = 20)
    private StageStatus closeoutStageStatus = StageStatus.NOT_STARTED;

    // ---- domain behaviour ----

    /** Starts (or reopens) a stage. Stages are places, not locks — any stage may start at any time. */
    public void startStage(EventStage stage) {
        setStageStatus(stage, StageStatus.IN_PROGRESS);
        syncLegacyPhaseOnStart(stage);
        syncDerivedStatus();
    }

    /** Marks a stage ready for its exit gate. Only an in-progress stage can become ready. */
    public void markStageReady(EventStage stage) {
        StageStatus current = getStageStatus(stage);
        if (current != StageStatus.IN_PROGRESS) {
            throw new InvalidTransitionException(
                "Cannot mark stage " + stage + " ready — current status is " + current + ", must be IN_PROGRESS.");
        }
        setStageStatus(stage, StageStatus.READY_FOR_GATE);
    }

    /** Passes a stage through its exit gate. The stage must have been started. */
    public void completeStage(EventStage stage) {
        StageStatus current = getStageStatus(stage);
        if (current == StageStatus.NOT_STARTED) {
            throw new InvalidTransitionException(
                "Cannot complete stage " + stage + " — it has not been started.");
        }
        setStageStatus(stage, StageStatus.COMPLETE);
        syncLegacyPhaseOnComplete(stage);
        syncDerivedStatus();
    }

    /** The first incomplete stage in lifecycle order; CLOSEOUT once every stage is complete. */
    public EventStage currentStage() {
        for (EventStage stage : EventStage.values()) {
            if (getStageStatus(stage) != StageStatus.COMPLETE) {
                return stage;
            }
        }
        return EventStage.CLOSEOUT;
    }

    public StageStatus getStageStatus(EventStage stage) {
        return switch (stage) {
            case CONCEPT      -> conceptStageStatus;
            case COORDINATION -> coordinationStageStatus;
            case CONTROL      -> controlStageStatus;
            case CULMINATION  -> culminationStageStatus;
            case CLOSEOUT     -> closeoutStageStatus;
        };
    }

    private void setStageStatus(EventStage stage, StageStatus stageStatus) {
        switch (stage) {
            case CONCEPT      -> this.conceptStageStatus      = stageStatus;
            case COORDINATION -> this.coordinationStageStatus = stageStatus;
            case CONTROL      -> this.controlStageStatus      = stageStatus;
            case CULMINATION  -> this.culminationStageStatus  = stageStatus;
            case CLOSEOUT     -> this.closeoutStageStatus     = stageStatus;
        }
    }

    /** One-way sync: the stage model drives the legacy phase columns until they are retired. */
    private void syncLegacyPhaseOnStart(EventStage stage) {
        switch (stage) {
            case CONCEPT, COORDINATION -> this.planningPhaseStatus     = PhaseStatus.ACTIVE;
            case CONTROL               -> this.coordinationPhaseStatus = PhaseStatus.ACTIVE;
            case CULMINATION           -> this.eventDayPhaseStatus     = PhaseStatus.ACTIVE;
            case CLOSEOUT              -> this.postEventPhaseStatus    = PhaseStatus.ACTIVE;
        }
    }

    /** Concept completion alone does not close the legacy planning phase — Coordination does. */
    private void syncLegacyPhaseOnComplete(EventStage stage) {
        switch (stage) {
            case CONCEPT      -> { /* planning phase stays active until Coordination completes */ }
            case COORDINATION -> this.planningPhaseStatus     = PhaseStatus.COMPLETED;
            case CONTROL      -> this.coordinationPhaseStatus = PhaseStatus.COMPLETED;
            case CULMINATION  -> this.eventDayPhaseStatus     = PhaseStatus.COMPLETED;
            case CLOSEOUT     -> this.postEventPhaseStatus    = PhaseStatus.COMPLETED;
        }
    }

    /** The client has approved the current concept and it is a locked baseline. */
    public boolean isConceptLocked() {
        return conceptLockedAt != null;
    }

    /** Reopens Concept without deleting or rewinding any downstream work. */
    public void reopenConceptStage() {
        setStageStatus(EventStage.CONCEPT, StageStatus.IN_PROGRESS);
        syncLegacyPhaseOnStart(EventStage.CONCEPT);
        syncDerivedStatus();
    }

    /** Locked once coordination or event-day work has started — prevents structural blueprint changes. */
    public boolean isGraphLocked() {
        return coordinationPhaseStatus == PhaseStatus.ACTIVE
            || coordinationPhaseStatus == PhaseStatus.COMPLETED
            || eventDayPhaseStatus == PhaseStatus.ACTIVE
            || eventDayPhaseStatus == PhaseStatus.COMPLETED;
    }

    /** Activates a phase. Any phase can be activated at any time — concurrent activation is intentional. */
    public void activatePhase(EventPhase phase) {
        setPhaseStatus(phase, PhaseStatus.ACTIVE);
        syncDerivedStatus();
    }

    /** Completes a phase. The phase must currently be ACTIVE. */
    public void completePhase(EventPhase phase) {
        PhaseStatus current = getPhaseStatus(phase);
        if (current != PhaseStatus.ACTIVE) {
            throw new InvalidTransitionException(
                "Cannot complete phase " + phase + " — current state is " + current + ", must be ACTIVE.");
        }
        setPhaseStatus(phase, PhaseStatus.COMPLETED);
        syncDerivedStatus();
    }

    /** Enforce the legacy lifecycle state machine; kept for backwards-compatible status transitions. */
    public void transitionStatus(EventStatus target, EventLifecycleStateMachine machine) {
        if (!machine.isValidTransition(this.status, target)) {
            throw new InvalidTransitionException(
                "Cannot transition event from " + this.status + " to " + target
                    + ". Allowed: " + machine.allowedList(this.status));
        }
        this.status = target;
    }

    private PhaseStatus getPhaseStatus(EventPhase phase) {
        return switch (phase) {
            case PLANNING     -> planningPhaseStatus;
            case PROMOTION    -> promotionPhaseStatus;
            case COORDINATION -> coordinationPhaseStatus;
            case EVENT_DAY    -> eventDayPhaseStatus;
            case POST_EVENT   -> postEventPhaseStatus;
        };
    }

    private void setPhaseStatus(EventPhase phase, PhaseStatus phaseStatus) {
        switch (phase) {
            case PLANNING     -> this.planningPhaseStatus     = phaseStatus;
            case PROMOTION    -> this.promotionPhaseStatus    = phaseStatus;
            case COORDINATION -> this.coordinationPhaseStatus = phaseStatus;
            case EVENT_DAY    -> this.eventDayPhaseStatus     = phaseStatus;
            case POST_EVENT   -> this.postEventPhaseStatus    = phaseStatus;
        }
    }

    /** Keeps the legacy `status` column in sync so list filtering and routing still work. */
    private void syncDerivedStatus() {
        if (postEventPhaseStatus == PhaseStatus.ACTIVE || postEventPhaseStatus == PhaseStatus.COMPLETED) {
            this.status = EventStatus.COMPLETED;
        } else if (eventDayPhaseStatus == PhaseStatus.ACTIVE || eventDayPhaseStatus == PhaseStatus.COMPLETED) {
            this.status = EventStatus.EXECUTION;
        } else if (coordinationPhaseStatus == PhaseStatus.ACTIVE || coordinationPhaseStatus == PhaseStatus.COMPLETED) {
            this.status = EventStatus.COORDINATION;
        } else {
            this.status = EventStatus.PLANNING;
        }
    }

    /** True when both dates are set and the event would end before it starts. */
    public boolean datesInverted() {
        return startDate != null && endDate != null && endDate.isBefore(startDate);
    }

    public void applyBrief(
        String eventName,
        EventType eventType,
        LocalDate startDate,
        LocalDate endDate,
        String venueName,
        String venueAddress,
        Integer attendeeCount,
        BigDecimal planningBudget
    ) {
        if (eventName != null && !eventName.isBlank()) {
            rename(eventName);
        }
        if (eventType != null) this.eventType = eventType;
        if (startDate != null) this.startDate = startDate;
        if (endDate != null) this.endDate = endDate;
        if (venueName != null && !venueName.isBlank()) this.venueName = venueName.trim();
        if (venueAddress != null && !venueAddress.isBlank()) this.venueAddress = venueAddress.trim();
        if (attendeeCount != null) this.attendeeCount = attendeeCount;
        if (planningBudget != null) this.planningBudget = planningBudget;
    }

    public void rename(String eventName) {
        if (eventName == null || eventName.isBlank()) {
            return;
        }
        this.name = eventName.trim();
        // Slugs identify the event in existing URLs, so renaming must not
        // invalidate links already shared with the team.
        if (this.slug == null || this.slug.isBlank()) {
            this.slug = generateSlug(this.name, this.getId());
        }
        this.eventCode = generateEventCode(this.name, this.getId());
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
