package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliverableAcceptanceMethod;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryStrategy;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageScheduleWindow;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Instant;
import java.math.BigDecimal;
import java.util.EnumSet;
import java.util.NoSuchElementException;
import java.util.UUID;

/**
 * Owns the package's provider engagements, inspectable outputs, and
 * package-scoped planning work while keeping those state machines separate.
 */
@Service
@RequiredArgsConstructor
public class PackageDeliveryService {

    private static final String PACKAGE_ENTITY = "DELIVERY_PACKAGE";
    private static final String PACKAGE_TASK = "DELIVERY_PACKAGE_TASK";

    private final CoordinationCommercialPort commercialPort;
    private final EventCollaborationPort eventPort;
    private final EventTeamMemberPort teamMemberPort;
    private final EventCollaborationService collaborationService;
    private final AdvanceDeliveryLifecycleService advanceLifecycle;
    private final TenantContext tenantContext;

    /** Adds an external provider relationship only to a strategy that permits one. */
    @Transactional
    public ServiceEngagement createEngagement(
        String eventIdOrSlug,
        UUID packageId,
        CreateEngagementCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        if (deliveryPackage.getDeliveryStrategy() != DeliveryStrategy.EXTERNAL
            && deliveryPackage.getDeliveryStrategy() != DeliveryStrategy.HYBRID
            && deliveryPackage.getDeliveryStrategy() != DeliveryStrategy.CLIENT_DIRECT
            && deliveryPackage.getDeliveryStrategy() != DeliveryStrategy.SPONSORED) {
            throw new IllegalStateException(
                "This package delivery strategy does not use an external provider.");
        }
        if (command.name() == null || command.name().isBlank()
            || command.brief() == null || command.brief().isBlank()) {
            throw new IllegalArgumentException("Engagement name and provider brief are required.");
        }
        validateEstimateAgainstPackage(deliveryPackage, command.estimatedAmount());
        ServiceEngagement engagement = new ServiceEngagement();
        engagement.setDeliveryPackageId(deliveryPackage.getId());
        engagement.setName(command.name().trim());
        engagement.setBrief(command.brief().trim());
        engagement.setEstimatedAmount(command.estimatedAmount());
        engagement.setLifecycleStatus(
            command.status() == null
                ? ServiceEngagementStatus.NEED_IDENTIFIED
                : command.status());
        engagement.setProviderId(command.providerId());
        engagement.setTargetDeliveryDate(command.targetDeliveryDate());
        ServiceEngagement saved = commercialPort.saveEngagement(engagement);
        track(
            event,
            saved.getId(),
            "SERVICE_ENGAGEMENT_CREATED",
            "External service engagement created: " + saved.getName()
        );
        return saved;
    }

    /** Prevents provider-service estimates from exceeding the package allocation. */
    private void validateEstimateAgainstPackage(
        DeliveryPackage deliveryPackage,
        BigDecimal estimatedAmount
    ) {
        validateEstimateAgainstPackage(deliveryPackage, estimatedAmount, null);
    }

    /**
     * Prevents provider-service estimates from exceeding the package allocation.
     *
     * <p>This is the canonical ceiling check for provider estimates — both
     * creating and re-estimating a service route through here so the two paths
     * can never diverge on what "over budget" means.
     *
     * <p>{@code excludedEngagementId} exists for the update path: when a planner
     * revises an existing service's estimate, that service's <em>current</em>
     * amount is already part of the stored total. Counting it alongside the new
     * amount would double-charge the package and reject edits that actually
     * lower the spend. Creation passes {@code null} and counts everything.
     */
    private void validateEstimateAgainstPackage(
        DeliveryPackage deliveryPackage,
        BigDecimal estimatedAmount,
        UUID excludedEngagementId
    ) {
        if (estimatedAmount == null || estimatedAmount.compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Provider service estimate cannot be negative.");
        }
        BigDecimal packageCeiling = commercialPort.findActiveAllocationsByPackageId(
                deliveryPackage.getId()).stream()
            .map(item -> item.getAmount() == null ? BigDecimal.ZERO : item.getAmount())
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal serviceTotal = commercialPort.findActiveEngagementsByPackageId(
                deliveryPackage.getId()).stream()
            .filter(item -> excludedEngagementId == null
                || !excludedEngagementId.equals(item.getId()))
            .map(item -> item.getEstimatedAmount() == null
                ? BigDecimal.ZERO : item.getEstimatedAmount())
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (serviceTotal.add(estimatedAmount).compareTo(packageCeiling) > 0) {
            throw new IllegalArgumentException(
                "Provider service estimates cannot exceed the package budget allocation.");
        }
    }

    /** Advances only the provider relationship, leaving package and money state untouched. */
    @Transactional
    public ServiceEngagement transitionEngagement(
        String eventIdOrSlug,
        UUID packageId,
        UUID engagementId,
        ServiceEngagementStatus targetStatus
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requirePackage(event, packageId);
        ServiceEngagement engagement = commercialPort
            .findEngagementByIdAndPackageId(engagementId, packageId)
            .orElseThrow(() -> new NoSuchElementException("Service engagement not found."));
        if (targetStatus == null) {
            throw new IllegalArgumentException("Service engagement status is required.");
        }
        validateEngagementTransition(engagement.getLifecycleStatus(), targetStatus);
        engagement.setLifecycleStatus(targetStatus);
        if (targetStatus == ServiceEngagementStatus.ACCEPTED) {
            engagement.setAcceptedAt(Instant.now());
        }
        if (targetStatus == ServiceEngagementStatus.CLOSED) {
            engagement.setClosedAt(Instant.now());
        }
        if (targetStatus == ServiceEngagementStatus.CANCELLED) {
            engagement.setActive(false);
        }
        ServiceEngagement saved = commercialPort.saveEngagement(engagement);
        track(
            event,
            saved.getId(),
            "SERVICE_ENGAGEMENT_STATUS_CHANGED",
            saved.getName() + " moved to " + targetStatus
        );
        return saved;
    }

    /**
     * Corrects the descriptive detail of a provider service already on a package.
     *
     * <p>This is deliberately separate from {@link #transitionEngagement}: that
     * method moves the service along its procurement lifecycle, whereas this one
     * fixes <em>what the service says</em> — a mistyped name, a sharpened brief,
     * a revised estimate, a moved target date — while leaving the lifecycle
     * status exactly where it is. Without this, correcting a typo would force a
     * planner to cancel and recreate, which destroys the procurement trail and
     * leaves a misleading CANCELLED record behind.
     *
     * <p>Editing is refused once the service reaches a terminal state. A closed
     * or cancelled service is history, and history is not rewritten.
     */
    @Transactional
    public ServiceEngagement updateEngagement(
        String eventIdOrSlug,
        UUID packageId,
        UUID engagementId,
        UpdateEngagementCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        ServiceEngagement engagement = commercialPort
            .findEngagementByIdAndPackageId(engagementId, packageId)
            .orElseThrow(() -> new NoSuchElementException("Service engagement not found."));
        if (engagement.getLifecycleStatus() == ServiceEngagementStatus.CLOSED
            || engagement.getLifecycleStatus() == ServiceEngagementStatus.CANCELLED) {
            throw new IllegalStateException(
                "A closed or cancelled provider service can no longer be edited.");
        }
        if (command.name() == null || command.name().isBlank()
            || command.brief() == null || command.brief().isBlank()) {
            throw new IllegalArgumentException("Engagement name and provider brief are required.");
        }
        // Exclude this engagement's stored amount so a re-estimate is not counted twice.
        validateEstimateAgainstPackage(deliveryPackage, command.estimatedAmount(), engagementId);
        engagement.setName(command.name().trim());
        engagement.setBrief(command.brief().trim());
        engagement.setEstimatedAmount(command.estimatedAmount());
        engagement.setTargetDeliveryDate(command.targetDeliveryDate());
        ServiceEngagement saved = commercialPort.saveEngagement(engagement);
        track(
            event,
            saved.getId(),
            "SERVICE_ENGAGEMENT_UPDATED",
            "Provider service details updated: " + saved.getName()
        );
        return saved;
    }

    /** Cancels an active provider need without erasing its procurement history. */
    @Transactional
    public ServiceEngagement cancelEngagement(
        String eventIdOrSlug,
        UUID packageId,
        UUID engagementId,
        String reason
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requirePackage(event, packageId);
        ServiceEngagement engagement = commercialPort
            .findEngagementByIdAndPackageId(engagementId, packageId)
            .orElseThrow(() -> new NoSuchElementException("Service engagement not found."));
        if (engagement.getLifecycleStatus() == ServiceEngagementStatus.CLOSED
            || engagement.getLifecycleStatus() == ServiceEngagementStatus.CANCELLED) {
            throw new IllegalStateException("A completed provider service cannot be cancelled.");
        }
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("Explain why this provider service is cancelled.");
        }
        engagement.setLifecycleStatus(ServiceEngagementStatus.CANCELLED);
        engagement.setActive(false);
        ServiceEngagement saved = commercialPort.saveEngagement(engagement);
        track(
            event,
            saved.getId(),
            "SERVICE_ENGAGEMENT_CANCELLED",
            saved.getName() + " cancelled: " + reason.trim()
        );
        return saved;
    }

    /** Creates an inspectable output with explicit acceptance criteria. */
    @Transactional
    public PackageDeliverable createDeliverable(
        String eventIdOrSlug,
        UUID packageId,
        CreateDeliverableCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        if (command.name() == null || command.name().isBlank()
            || command.acceptanceCriteria() == null
            || command.acceptanceCriteria().isBlank()) {
            throw new IllegalArgumentException(
                "Deliverable name and acceptance criteria are required.");
        }
        if (command.ownerTeamMemberId() != null) {
            teamMemberPort.findTeamMemberByIdAndEventId(
                    command.ownerTeamMemberId(),
                    event.getId())
                .orElseThrow(() -> new IllegalArgumentException(
                    "Deliverable owner must belong to the event planning team."));
        }
        if (command.serviceEngagementId() != null) {
            commercialPort.findEngagementByIdAndPackageId(
                    command.serviceEngagementId(),
                    deliveryPackage.getId())
                .orElseThrow(() -> new IllegalArgumentException(
                    "Service engagement does not belong to this package."));
        }
        PackageDeliverable deliverable = new PackageDeliverable();
        deliverable.setDeliveryPackageId(deliveryPackage.getId());
        deliverable.setServiceEngagementId(command.serviceEngagementId());
        deliverable.setName(command.name().trim());
        deliverable.setDescription(trimToNull(command.description()));
        deliverable.setAcceptanceCriteria(command.acceptanceCriteria().trim());
        deliverable.setOwnerTeamMemberId(command.ownerTeamMemberId());
        deliverable.setDueDate(command.dueDate());
        // Timing + deemed-acceptance config, defaulted when the caller omits them:
        // pre-event timing, deemed-acceptance on, a 5-day window.
        deliverable.setTimingProfile(
            command.timingProfile() == null
                ? PackageScheduleWindow.PRE_EVENT
                : command.timingProfile());
        deliverable.setDeemedAcceptanceEnabled(
            command.deemedAcceptanceEnabled() == null || command.deemedAcceptanceEnabled());
        deliverable.setDeemedAcceptanceDays(
            command.deemedAcceptanceDays() == null || command.deemedAcceptanceDays() < 1
                ? 5
                : command.deemedAcceptanceDays());
        PackageDeliverable saved = commercialPort.saveDeliverable(deliverable);
        track(
            event,
            saved.getId(),
            "PACKAGE_DELIVERABLE_CREATED",
            "Deliverable defined: " + saved.getName()
        );
        return saved;
    }

    /** Accepts an output explicitly; package acceptance later checks all outputs. */
    @Transactional
    public PackageDeliverable acceptDeliverable(
        String eventIdOrSlug,
        UUID packageId,
        UUID deliverableId
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requirePackage(event, packageId);
        PackageDeliverable deliverable = requireDeliverable(packageId, deliverableId);
        validateDeliverableTransition(
            deliverable.getStatus(), PackageDeliverableStatus.ACCEPTED);
        deliverable.setStatus(PackageDeliverableStatus.ACCEPTED);
        deliverable.setAcceptedBy(tenantContext.getUserId());
        deliverable.setAcceptedAt(Instant.now());
        deliverable.setAcceptanceMethod(DeliverableAcceptanceMethod.EXPLICIT);
        PackageDeliverable saved = commercialPort.saveDeliverable(deliverable);
        track(
            event,
            saved.getId(),
            "PACKAGE_DELIVERABLE_ACCEPTED",
            "Deliverable accepted: " + saved.getName()
        );
        advanceLifecycle.onDeliverableSettled(event, saved, tenantContext.getUserId());
        return saved;
    }

    /**
     * Records that the provider has handed a deliverable over for review, which
     * starts the deemed-acceptance clock (stamps submittedAt). In this slice the
     * planner hand-records the submission; vendor self-submit arrives in Slice 5.
     */
    @Transactional
    public PackageDeliverable submitDeliverable(
        String eventIdOrSlug,
        UUID packageId,
        UUID deliverableId
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requirePackage(event, packageId);
        PackageDeliverable deliverable = requireDeliverable(packageId, deliverableId);
        validateDeliverableTransition(
            deliverable.getStatus(), PackageDeliverableStatus.SUBMITTED);
        deliverable.setStatus(PackageDeliverableStatus.SUBMITTED);
        deliverable.setSubmittedAt(Instant.now());
        PackageDeliverable saved = commercialPort.saveDeliverable(deliverable);
        track(
            event,
            saved.getId(),
            "PACKAGE_DELIVERABLE_SUBMITTED",
            "Deliverable submitted for review: " + saved.getName()
        );
        return saved;
    }

    /**
     * Sends a submitted deliverable back for rework and stops its deemed clock
     * (clears submittedAt), so a deliverable awaiting changes never auto-accepts.
     */
    @Transactional
    public PackageDeliverable requestDeliverableChanges(
        String eventIdOrSlug,
        UUID packageId,
        UUID deliverableId,
        String reason
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requirePackage(event, packageId);
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("Explain what changes are required.");
        }
        PackageDeliverable deliverable = requireDeliverable(packageId, deliverableId);
        validateDeliverableTransition(
            deliverable.getStatus(), PackageDeliverableStatus.CHANGES_REQUIRED);
        deliverable.setStatus(PackageDeliverableStatus.CHANGES_REQUIRED);
        deliverable.setSubmittedAt(null);
        PackageDeliverable saved = commercialPort.saveDeliverable(deliverable);
        track(
            event,
            saved.getId(),
            "PACKAGE_DELIVERABLE_CHANGES_REQUESTED",
            "Changes requested on " + saved.getName() + ": " + reason.trim()
        );
        return saved;
    }

    /**
     * Waives a deliverable that is no longer required. A waived deliverable
     * counts as "done" — it satisfies package acceptance and the delivery
     * cascade — without ever having been accepted.
     */
    @Transactional
    public PackageDeliverable waiveDeliverable(
        String eventIdOrSlug,
        UUID packageId,
        UUID deliverableId,
        String reason
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requirePackage(event, packageId);
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("Explain why this deliverable is waived.");
        }
        PackageDeliverable deliverable = requireDeliverable(packageId, deliverableId);
        validateDeliverableTransition(
            deliverable.getStatus(), PackageDeliverableStatus.WAIVED);
        deliverable.setStatus(PackageDeliverableStatus.WAIVED);
        PackageDeliverable saved = commercialPort.saveDeliverable(deliverable);
        track(
            event,
            saved.getId(),
            "PACKAGE_DELIVERABLE_WAIVED",
            "Deliverable waived: " + saved.getName() + " — " + reason.trim()
        );
        advanceLifecycle.onDeliverableSettled(event, saved, tenantContext.getUserId());
        return saved;
    }

    /** Resolves a deliverable within its package boundary. */
    private PackageDeliverable requireDeliverable(UUID packageId, UUID deliverableId) {
        return commercialPort.findDeliverableByIdAndPackageId(deliverableId, packageId)
            .orElseThrow(() -> new NoSuchElementException("Package deliverable not found."));
    }

    /**
     * Prevents deliverable states from being skipped or reversed. WAIVED is
     * reachable from any non-terminal state; the two terminal states
     * (ACCEPTED, WAIVED) are frozen. Mirrors the engagement transition guard.
     */
    private void validateDeliverableTransition(
        PackageDeliverableStatus current,
        PackageDeliverableStatus target
    ) {
        if (current == target) {
            return;
        }
        if (target == PackageDeliverableStatus.WAIVED
            && current != PackageDeliverableStatus.ACCEPTED
            && current != PackageDeliverableStatus.WAIVED) {
            return;
        }
        EnumSet<PackageDeliverableStatus> allowed = switch (current) {
            case DEFINED -> EnumSet.of(
                PackageDeliverableStatus.IN_PROGRESS, PackageDeliverableStatus.SUBMITTED);
            case IN_PROGRESS -> EnumSet.of(PackageDeliverableStatus.SUBMITTED);
            case SUBMITTED -> EnumSet.of(
                PackageDeliverableStatus.ACCEPTED, PackageDeliverableStatus.CHANGES_REQUIRED);
            case CHANGES_REQUIRED -> EnumSet.of(PackageDeliverableStatus.SUBMITTED);
            case ACCEPTED, WAIVED -> EnumSet.noneOf(PackageDeliverableStatus.class);
        };
        if (!allowed.contains(target)) {
            throw new IllegalStateException(
                "Deliverable cannot move from " + current + " to " + target + ".");
        }
    }

    /**
     * Creates a real WorkItem beneath the package. Unlike the abandoned sibling
     * rule, this lets internal planning work support an external engagement.
     */
    @Transactional
    public WorkItem createTask(
        String eventIdOrSlug,
        UUID packageId,
        CreatePackageTaskCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        if (command.title() == null || command.title().isBlank()) {
            throw new IllegalArgumentException("Task title is required.");
        }
        EventTeamMember assignee = command.assignedTo() == null
            ? null
            : teamMemberPort.findTeamMemberByIdAndEventId(command.assignedTo(), event.getId())
                .orElseThrow(() -> new IllegalArgumentException(
                    "Task assignee must belong to the event planning team."));
        UUID taskContextId = UUID.randomUUID();
        WorkItem saved = collaborationService.synchronizeWorkItem(
            new EventCollaborationService.WorkItemProjection(
                event.getOrganizationId(),
                event.getId(),
                PACKAGE_TASK,
                taskContextId,
                PACKAGE_ENTITY,
                deliveryPackage.getId(),
                "TASK",
                "COORDINATION",
                command.title().trim(),
                trimToNull(command.description()),
                "OPEN",
                normalizePriority(command.priority()),
                assignee == null ? null : assignee.getUserId(),
                tenantContext.getUserId(),
                command.dueDate(),
                null
            )
        );
        track(
            event,
            saved.getContextId(),
            "PACKAGE_TASK_CREATED",
            "Package task created: " + saved.getTitle()
        );
        return saved;
    }

    /** Emits a standard event activity for package delivery mutations. */
    private void track(Event event, UUID entityId, String type, String summary) {
        collaborationService.trackActivity(
            event.getOrganizationId(),
            event.getId(),
            type,
            PACKAGE_ENTITY,
            entityId,
            tenantContext.getUserId(),
            summary,
            null
        );
    }

    /** Resolves a package inside its event boundary. */
    private DeliveryPackage requirePackage(Event event, UUID packageId) {
        return commercialPort.findPackageByIdAndEventId(packageId, event.getId())
            .orElseThrow(() -> new NoSuchElementException("Delivery package not found."));
    }

    /** Prevents provider sourcing and delivery states from being skipped or reversed. */
    private void validateEngagementTransition(
        ServiceEngagementStatus current,
        ServiceEngagementStatus target
    ) {
        if (current == target) {
            return;
        }
        if (target == ServiceEngagementStatus.CANCELLED
            && current != ServiceEngagementStatus.CLOSED
            && current != ServiceEngagementStatus.CANCELLED) {
            return;
        }
        EnumSet<ServiceEngagementStatus> allowed = switch (current) {
            case NEED_IDENTIFIED -> EnumSet.of(ServiceEngagementStatus.BRIEF_READY);
            case BRIEF_READY -> EnumSet.of(ServiceEngagementStatus.SOURCING);
            case SOURCING -> EnumSet.of(ServiceEngagementStatus.QUOTES_RECEIVED);
            case QUOTES_RECEIVED -> EnumSet.of(ServiceEngagementStatus.RECOMMENDED);
            case RECOMMENDED -> EnumSet.of(ServiceEngagementStatus.AWARD_PENDING);
            case AWARD_PENDING -> EnumSet.of(ServiceEngagementStatus.AWARDED);
            case AWARDED -> EnumSet.of(ServiceEngagementStatus.CONTRACTED);
            case CONTRACTED -> EnumSet.of(ServiceEngagementStatus.IN_DELIVERY);
            case IN_DELIVERY -> EnumSet.of(ServiceEngagementStatus.DELIVERED);
            case DELIVERED -> EnumSet.of(ServiceEngagementStatus.ACCEPTED);
            case ACCEPTED -> EnumSet.of(ServiceEngagementStatus.CLOSED);
            case CLOSED, CANCELLED -> EnumSet.noneOf(ServiceEngagementStatus.class);
        };
        if (!allowed.contains(target)) {
            throw new IllegalStateException(
                "Service engagement cannot move from " + current + " to " + target + ".");
        }
    }

    /** Resolves an event inside the signed-in organization. */
    private Event requireEvent(String eventIdOrSlug) {
        return eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .filter(event -> event.getOrganizationId().equals(tenantContext.getOrganizationId()))
            .orElseThrow(() -> new NoSuchElementException("Event not found."));
    }

    /** Normalizes task priority to the collaboration model's supported values. */
    private String normalizePriority(String priority) {
        if (priority == null || priority.isBlank()) {
            return "MEDIUM";
        }
        String normalized = priority.trim().toUpperCase();
        return switch (normalized) {
            case "LOW", "MEDIUM", "HIGH", "CRITICAL" -> normalized;
            default -> "MEDIUM";
        };
    }

    /** Converts blank optional text to null at the application boundary. */
    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /** Input for opening an external provider relationship beneath a package. */
    public record CreateEngagementCommand(
        String name,
        String brief,
        BigDecimal estimatedAmount,
        ServiceEngagementStatus status,
        UUID providerId,
        java.time.LocalDate targetDeliveryDate
    ) {}

    /**
     * Input for correcting an existing provider service's descriptive detail.
     *
     * <p>Carries no {@code status} or {@code providerId} on purpose — lifecycle
     * and provider selection move through their own dedicated commands, so an
     * edit can never silently reassign or advance the engagement.
     */
    public record UpdateEngagementCommand(
        String name,
        String brief,
        BigDecimal estimatedAmount,
        java.time.LocalDate targetDeliveryDate
    ) {}

    /**
     * Input for defining a package output and how it will be accepted. The three
     * timing/deemed fields are nullable so callers may omit them and take the
     * defaults applied in {@link #createDeliverable} (pre-event, deemed on, 5 days).
     */
    public record CreateDeliverableCommand(
        UUID serviceEngagementId,
        String name,
        String description,
        String acceptanceCriteria,
        UUID ownerTeamMemberId,
        java.time.LocalDate dueDate,
        PackageScheduleWindow timingProfile,
        Boolean deemedAcceptanceEnabled,
        Integer deemedAcceptanceDays
    ) {}

    /** Input for a person-level planning action beneath the package. */
    public record CreatePackageTaskCommand(
        String title,
        String description,
        String priority,
        UUID assignedTo,
        java.time.LocalDate dueDate
    ) {}
}
