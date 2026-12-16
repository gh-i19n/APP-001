package org.i19n.eventorch.modules.event.planning.application;

import org.springframework.beans.factory.annotation.Autowired;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.ProcurementPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageEventCoverage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialLedgerEntry;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBudget;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageAllocation;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerEntryType;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.DirectBookingStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliverableAcceptanceMethod;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryStrategy;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageScheduleWindow;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageTeamRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceEngagementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceSourcingRoute;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.i19n.eventorch.shared.TenantContext;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.springframework.stereotype.Service;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.EnumSet;
import java.util.HashSet;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Set;
import java.util.UUID;

/**
 * Owns the package's provider engagements, inspectable outputs, and
 * package-scoped planning work while keeping those state machines separate.
 */
@Service
public class PackageDeliveryService {

    private static final String PACKAGE_ENTITY = "DELIVERY_PACKAGE";
    private static final String PACKAGE_TASK = EventCollaborationService.PACKAGE_TASK;

    private final CoordinationCommercialPort commercialPort;
    private final ProcurementPort procurementPort;
    private final EventCollaborationPort eventPort;
    private final EventTeamMemberPort teamMemberPort;
    private final EventCollaborationService collaborationService;
    private final AdvanceDeliveryLifecycleService advanceLifecycle;
    private final EventDocumentService documentService;
    private final PackageCommercialService packageCommercialService;
    private final TenantContext tenantContext;
    private final ApplicationTime applicationTime;

    @Autowired
    public PackageDeliveryService(
        CoordinationCommercialPort commercialPort,
        ProcurementPort procurementPort,
        EventCollaborationPort eventPort,
        EventTeamMemberPort teamMemberPort,
        EventCollaborationService collaborationService,
        AdvanceDeliveryLifecycleService advanceLifecycle,
        EventDocumentService documentService,
        PackageCommercialService packageCommercialService,
        TenantContext tenantContext,
        ApplicationTime applicationTime
    ) {
        this.commercialPort = commercialPort;
        this.procurementPort = procurementPort;
        this.eventPort = eventPort;
        this.teamMemberPort = teamMemberPort;
        this.collaborationService = collaborationService;
        this.advanceLifecycle = advanceLifecycle;
        this.documentService = documentService;
        this.packageCommercialService = packageCommercialService;
        this.tenantContext = tenantContext;
        this.applicationTime = applicationTime;
    }

    /** Compatibility constructor for callers using the previous service signature without application time. */
    public PackageDeliveryService(
        CoordinationCommercialPort commercialPort,
        ProcurementPort procurementPort,
        EventCollaborationPort eventPort,
        EventTeamMemberPort teamMemberPort,
        EventCollaborationService collaborationService,
        AdvanceDeliveryLifecycleService advanceLifecycle,
        EventDocumentService documentService,
        PackageCommercialService packageCommercialService,
        TenantContext tenantContext
    ) {
        this(commercialPort, procurementPort, eventPort, teamMemberPort,
            collaborationService, advanceLifecycle, documentService,
            packageCommercialService, tenantContext,
            ApplicationTime.systemUtc());
    }

    /** Adds an external provider relationship only to a strategy that permits one. */
    @Transactional
    public ServiceEngagement createEngagement(
        String eventIdOrSlug,
        UUID packageId,
        CreateEngagementCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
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
        if (command.sourcingRoute() == ServiceSourcingRoute.OTHER_ARRANGEMENT) {
            throw unavailableOtherArrangement();
        }
        // A service may be created before its internal coordinator is chosen —
        // this is what lets a package be assembled from a template (which
        // prefills provider needs) before anyone has been made Accountable, and
        // it matches how deliverables and tasks in the same flow accept a null
        // owner. When a coordinator IS named, it must still be an eligible
        // Accountable/Responsible member. The service stays unassigned and
        // cannot advance until a coordinator is assigned, because
        // transitionEngagement re-checks the coordinator on every non-cancel
        // move — so allowing null here does not let uncoordinated work progress.
        PackageTaskOwner coordinator =
            command.coordinatorPackageMemberId() == null
                ? null
                : requireServiceCoordinator(
                    event,
                    deliveryPackage,
                    command.coordinatorPackageMemberId()
                );
        validateEstimateAgainstPackage(deliveryPackage, command.estimatedAmount());
        ServiceEngagement engagement = new ServiceEngagement();
        engagement.setDeliveryPackageId(deliveryPackage.getId());
        engagement.setName(command.name().trim());
        engagement.setBrief(command.brief().trim());
        engagement.setCompletionCheck(trimToNull(command.completionCheck()));
        engagement.setSourcingRoute(command.sourcingRoute() == null
            ? ServiceSourcingRoute.UNDECIDED : command.sourcingRoute());
        engagement.setEstimatedAmount(command.estimatedAmount());
        engagement.setLifecycleStatus(
            command.status() == null
                ? ServiceEngagementStatus.NEED_IDENTIFIED
                : command.status());
        engagement.setProviderId(command.providerId());
        engagement.setCoordinatorPackageMemberId(
            coordinator == null ? null : coordinator.packageMember().getId());
        // Each service can have its own readiness milestone, bounded by the
        // package's preparation window. Older callers that omit the date use
        // the package ready-by date as a safe default.
        java.time.LocalDate serviceReadyBy = command.targetDeliveryDate() == null
            ? deliveryPackage.getTargetEndDate()
            : command.targetDeliveryDate();
        validatePreparationDueDate(deliveryPackage, serviceReadyBy);
        validateServiceDeliverableDates(serviceReadyBy, command.deliverables());
        engagement.setTargetDeliveryDate(serviceReadyBy);
        engagement.setScheduleWindow(command.scheduleWindow());
        ServiceEngagement saved = commercialPort.saveEngagement(engagement);
        refreshPackageEventCoverage(deliveryPackage);
        saveServiceDeliverables(
            eventIdOrSlug, packageId, saved.getId(), command.deliverables(), false);
        track(
            event,
            packageId,
            saved.getId(),
            "SERVICE_ENGAGEMENT_CREATED",
            "External service engagement created: " + saved.getName()
        );
        if (coordinator != null) {
            notifyPackageAssignment(
                event,
                deliveryPackage,
                coordinator.eventTeamMember(),
                "SERVICE_COORDINATION_ASSIGNED",
                "Provider service assigned to you",
                saved.getName()
            );
        }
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
        DeliveryPackage deliveryPackage = requireServiceExecutionPackage(event, packageId);
        ServiceEngagement engagement = commercialPort
            .findEngagementByIdAndPackageId(engagementId, packageId)
            .orElseThrow(() -> new NoSuchElementException("Service engagement not found."));
        if (targetStatus == null) {
            throw new IllegalArgumentException("Service engagement status is required.");
        }
        if (targetStatus == ServiceEngagementStatus.AWARDED) {
            throw new IllegalStateException(
                "Award a provider through the approved procurement decision.");
        }
        if (targetStatus == ServiceEngagementStatus.CONTRACTED) {
            throw new IllegalStateException(
                "Record the signed agreement reference before confirming the contract.");
        }
        if (engagement.getSourcingRoute() == ServiceSourcingRoute.UNDECIDED
            && targetStatus != ServiceEngagementStatus.CANCELLED) {
            throw new IllegalStateException("Choose how this service will be sourced first.");
        }
        if (engagement.getSourcingRoute() == ServiceSourcingRoute.DIRECT_BOOKING
            && engagement.getDirectBookingStatus() != DirectBookingStatus.NONE
            && isPreAwardStatus(engagement.getLifecycleStatus())
            && targetStatus != ServiceEngagementStatus.CANCELLED) {
            throw new IllegalStateException(
                "Finish the direct booking approval and agreement before moving to delivery.");
        }
        if (engagement.getSourcingRoute() == ServiceSourcingRoute.DIRECT_BOOKING
            && targetStatus == ServiceEngagementStatus.CANCELLED) {
            throw new IllegalStateException("Use the cancellation action and record the reason.");
        }
        if (engagement.getSourcingRoute() != ServiceSourcingRoute.RFP
            && (targetStatus == ServiceEngagementStatus.SOURCING
                || targetStatus == ServiceEngagementStatus.QUOTES_RECEIVED
                || targetStatus == ServiceEngagementStatus.RECOMMENDED
                || targetStatus == ServiceEngagementStatus.AWARD_PENDING)) {
            throw new IllegalStateException("This service does not use an RFP.");
        }
        if (engagement.getSourcingRoute() == ServiceSourcingRoute.RFP
            && (targetStatus == ServiceEngagementStatus.BRIEF_READY
                || targetStatus == ServiceEngagementStatus.SOURCING
                || targetStatus == ServiceEngagementStatus.QUOTES_RECEIVED
                || targetStatus == ServiceEngagementStatus.RECOMMENDED
                || targetStatus == ServiceEngagementStatus.AWARD_PENDING)) {
            throw new IllegalStateException("RFP progress is recorded in the supplier sourcing workflow.");
        }
        if (targetStatus == ServiceEngagementStatus.ACCEPTED) {
            boolean hasLinkedDeliverables = commercialPort
                .findDeliverablesByPackageId(packageId)
                .stream()
                .anyMatch(item -> engagementId.equals(item.getServiceEngagementId()));
            if (hasLinkedDeliverables) {
                throw new IllegalStateException(
                    "Accept or waive this service's linked deliverables; the service will be accepted when they are all settled.");
            }
            if (engagement.getCompletionCheck() == null
                || engagement.getCompletionCheck().isBlank()) {
                throw new IllegalStateException(
                    "Define a service-level completion check before accepting this service.");
            }
            throw new IllegalStateException(
                "Use the service completion confirmation to record how this check was met.");
        }
        if (targetStatus != ServiceEngagementStatus.CANCELLED) {
            requireServiceCoordinator(
                event,
                deliveryPackage,
                engagement.getCoordinatorPackageMemberId()
            );
        }
        validateEngagementTransition(engagement.getLifecycleStatus(), targetStatus);
        engagement.setLifecycleStatus(targetStatus);
        if (targetStatus == ServiceEngagementStatus.ACCEPTED) {
            engagement.setAcceptedAt(applicationTime.now());
        }
        if (targetStatus == ServiceEngagementStatus.CLOSED) {
            engagement.setClosedAt(applicationTime.now());
        }
        if (targetStatus == ServiceEngagementStatus.CANCELLED) {
            engagement.setActive(false);
        }
        ServiceEngagement saved = commercialPort.saveEngagement(engagement);
        if (targetStatus == ServiceEngagementStatus.CANCELLED) {
            refreshPackageEventCoverage(deliveryPackage);
        }
        track(
            event,
            packageId,
            saved.getId(),
            "SERVICE_ENGAGEMENT_STATUS_CHANGED",
            saved.getName() + " moved to " + targetStatus
        );
        return saved;
    }

    /** Chooses the execution route without rewriting the approved service brief. */
    @Transactional
    public ServiceEngagement chooseSourcingRoute(
        String eventIdOrSlug, UUID packageId, UUID engagementId, ServiceSourcingRoute route
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requireServiceExecutionPackage(event, packageId);
        ServiceEngagement engagement = commercialPort.findEngagementByIdAndPackageId(engagementId, packageId)
            .orElseThrow(() -> new NoSuchElementException("Service engagement not found."));
        if (route == null || route == ServiceSourcingRoute.UNDECIDED) {
            throw new IllegalArgumentException("Choose an RFP, direct booking, or another arrangement.");
        }
        if (route == ServiceSourcingRoute.OTHER_ARRANGEMENT) {
            throw unavailableOtherArrangement();
        }
        if (!engagement.isActive() || !isPreAwardStatus(engagement.getLifecycleStatus())
            || engagement.getDirectBookingStatus() != DirectBookingStatus.NONE
            || procurementPort.findActiveRfpByEngagementId(engagementId).isPresent()) {
            throw new IllegalStateException("The sourcing route cannot change after supplier work or delivery begins.");
        }
        engagement.setSourcingRoute(route);
        ServiceEngagement saved = commercialPort.saveEngagement(engagement);
        track(event, packageId, engagementId, "SERVICE_ENGAGEMENT_ROUTE_CHOSEN",
            saved.getName() + " sourcing route: " + route);
        return saved;
    }

    /** Records the agreement used to fulfil this service before delivery starts. */
    @Transactional
    public ServiceEngagement confirmArrangement(
        String eventIdOrSlug, UUID packageId, UUID engagementId, String reference
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requireServiceExecutionPackage(event, packageId);
        ServiceEngagement engagement = commercialPort.findEngagementByIdAndPackageId(engagementId, packageId)
            .orElseThrow(() -> new NoSuchElementException("Service engagement not found."));
        if (reference == null || reference.isBlank()) {
            throw new IllegalArgumentException("Record the booking or signed agreement reference.");
        }
        if (!engagement.isActive()) {
            throw new IllegalStateException("Cancelled services cannot be changed.");
        }
        if (engagement.getSourcingRoute() == ServiceSourcingRoute.RFP) {
            if (engagement.getLifecycleStatus() != ServiceEngagementStatus.AWARDED) {
                throw new IllegalStateException("Approve a supplier award before confirming the agreement.");
            }
        } else if (engagement.getSourcingRoute() == ServiceSourcingRoute.UNDECIDED) {
            throw new IllegalStateException("Choose how this service will be sourced first.");
        } else if (engagement.getSourcingRoute() == ServiceSourcingRoute.DIRECT_BOOKING) {
            throw new IllegalStateException(
                "Upload the approved direct booking agreement before confirming this service.");
        } else if (!isPreAwardStatus(engagement.getLifecycleStatus())) {
            throw new IllegalStateException("This arrangement has already progressed.");
        }
        engagement.setFulfilmentReference(reference.trim());
        engagement.setLifecycleStatus(ServiceEngagementStatus.CONTRACTED);
        ServiceEngagement saved = commercialPort.saveEngagement(engagement);
        track(event, packageId, engagementId, "SERVICE_ENGAGEMENT_ARRANGEMENT_CONFIRMED",
            saved.getName() + " arrangement confirmed: " + reference.trim());
        return saved;
    }

    public record BookingEvidence(String filename, String contentType, byte[] content) {}

    /** Submits a documented direct booking for the Lead Planner's financial decision. */
    @Transactional
    public ServiceEngagement submitDirectBooking(
        String eventIdOrSlug, UUID packageId, UUID engagementId,
        String providerName, BigDecimal amount, BookingEvidence offer
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requireServiceExecutionPackage(event, packageId);
        ServiceEngagement engagement = requireDirectBooking(packageId, engagementId);
        if (!isPreAwardStatus(engagement.getLifecycleStatus())
            || (engagement.getDirectBookingStatus() != DirectBookingStatus.NONE
                && engagement.getDirectBookingStatus() != DirectBookingStatus.REJECTED)) {
            throw new IllegalStateException("This direct booking can no longer be submitted.");
        }
        if (providerName == null || providerName.isBlank() || providerName.trim().length() > 255) {
            throw new IllegalArgumentException("Enter the provider's name (up to 255 characters).");
        }
        if (amount == null || amount.compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Enter a proposed amount greater than zero.");
        }
        if (amount.precision() > 20 || amount.stripTrailingZeros().scale() > 2) {
            throw new IllegalArgumentException("Enter an amount with no more than two decimal places.");
        }
        validateBookingEvidence(offer);
        var document = documentService.storeDocument(
            event.getId(), engagementId, "SERVICE_BOOKING_OFFER",
            offer.filename(), "application/pdf", offer.content(),
            tenantContext.getUserId(), null);
        engagement.setDirectBookingProviderName(providerName.trim());
        engagement.setDirectBookingAmount(amount);
        engagement.setDirectBookingOfferDocumentId(document.getId());
        engagement.setDirectBookingAgreementDocumentId(null);
        engagement.setDirectBookingDecisionReason(null);
        engagement.setDirectBookingReviewedBy(null);
        engagement.setDirectBookingReviewedAt(null);
        engagement.setDirectBookingStatus(DirectBookingStatus.PENDING_APPROVAL);
        ServiceEngagement saved = commercialPort.saveEngagement(engagement);
        track(event, packageId, engagementId, "DIRECT_BOOKING_SUBMITTED",
            saved.getName() + " direct booking submitted for Lead Planner approval");
        collaborationService.notifyUser(
            event, event.getLeadPlannerId(), tenantContext.getUserId(),
            "DIRECT_BOOKING_APPROVAL_REQUESTED", "Direct booking needs approval",
            saved.getName() + " · " + saved.getDirectBookingProviderName(),
            "SERVICE_ENGAGEMENT", engagementId);
        return saved;
    }

    /** Approves the financial commitment or returns it to the coordinator for revision. */
    @Transactional
    public ServiceEngagement decideDirectBooking(
        String eventIdOrSlug, UUID packageId, UUID engagementId,
        boolean approved, String reason
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requireServiceExecutionPackage(event, packageId);
        ServiceEngagement engagement = requireDirectBooking(packageId, engagementId);
        if (engagement.getDirectBookingStatus() != DirectBookingStatus.PENDING_APPROVAL) {
            throw new IllegalStateException("This direct booking is not awaiting approval.");
        }
        if (!approved && (reason == null || reason.isBlank())) {
            throw new IllegalArgumentException("Give a reason so the booking can be revised.");
        }
        if (approved) {
            CommercialBudget budget = commercialPort.findBudgetByEventId(event.getId())
                .orElseThrow(() -> new IllegalStateException(
                    "The event needs a Coordination budget before a booking can be approved."));
            PackageAllocation allocation = commercialPort.findActiveAllocationsByPackageId(packageId)
                .stream().findFirst().orElseThrow(() -> new IllegalStateException(
                    "Set package funding before approving a direct booking."));
            CommercialLedgerEntry quote = packageCommercialService.appendEntry(
                event.getId().toString(), packageId,
                new PackageCommercialService.AppendLedgerEntryCommand(
                    allocation.getId(), engagementId, null, null,
                    CommercialLedgerEntryType.SUPPLIER_QUOTE, CommercialLedgerStatus.APPROVED,
                    engagement.getDirectBookingAmount(), budget.getCurrency(),
                    "DIRECT-BOOKING-OFFER:" + engagement.getDirectBookingOfferDocumentId(),
                    "Direct booking offer from " + engagement.getDirectBookingProviderName(),
                    applicationTime.todayForEvent(event)));
            packageCommercialService.appendEntry(
                event.getId().toString(), packageId,
                new PackageCommercialService.AppendLedgerEntryCommand(
                    allocation.getId(), engagementId, quote.getId(), null,
                    CommercialLedgerEntryType.COMMITMENT, CommercialLedgerStatus.APPROVED,
                    engagement.getDirectBookingAmount(), budget.getCurrency(),
                    "DIRECT-BOOKING-APPROVAL:" + engagement.getDirectBookingOfferDocumentId(),
                    "Lead Planner approved direct booking with " + engagement.getDirectBookingProviderName(),
                    applicationTime.todayForEvent(event)));
        }
        engagement.setDirectBookingStatus(
            approved ? DirectBookingStatus.APPROVED : DirectBookingStatus.REJECTED);
        engagement.setDirectBookingDecisionReason(approved ? null : reason.trim());
        engagement.setDirectBookingReviewedBy(tenantContext.getUserId());
        engagement.setDirectBookingReviewedAt(applicationTime.now());
        ServiceEngagement saved = commercialPort.saveEngagement(engagement);
        track(event, packageId, engagementId,
            approved ? "DIRECT_BOOKING_APPROVED" : "DIRECT_BOOKING_REJECTED",
            saved.getName() + (approved ? " direct booking approved" : " direct booking returned for revision"));
        if (saved.getCoordinatorPackageMemberId() != null) {
            commercialPort.findActivePackageTeam(packageId).stream()
                .filter(member -> member.getId().equals(saved.getCoordinatorPackageMemberId()))
                .findFirst()
                .flatMap(member -> teamMemberPort.findTeamMemberByIdAndEventId(
                    member.getTeamMemberId(), event.getId()))
                .ifPresent(member -> collaborationService.notifyUser(
                    event, member.getUserId(), tenantContext.getUserId(),
                    approved ? "DIRECT_BOOKING_APPROVED" : "DIRECT_BOOKING_REJECTED",
                    approved ? "Direct booking approved" : "Direct booking needs revision",
                    saved.getName(), "SERVICE_ENGAGEMENT", engagementId));
        }
        return saved;
    }

    /** Stores the approved booking confirmation before moving the service to contracted. */
    @Transactional
    public ServiceEngagement confirmDirectBooking(
        String eventIdOrSlug, UUID packageId, UUID engagementId,
        String reference, BookingEvidence agreement
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requireServiceExecutionPackage(event, packageId);
        ServiceEngagement engagement = requireDirectBooking(packageId, engagementId);
        if (engagement.getDirectBookingStatus() != DirectBookingStatus.APPROVED
            || !isPreAwardStatus(engagement.getLifecycleStatus())) {
            throw new IllegalStateException("The Lead Planner must approve this booking before it is confirmed.");
        }
        if (reference == null || reference.isBlank() || reference.trim().length() > 255) {
            throw new IllegalArgumentException("Enter the booking or signed agreement reference.");
        }
        validateBookingEvidence(agreement);
        var document = documentService.storeDocument(
            event.getId(), engagementId, "SERVICE_BOOKING_AGREEMENT",
            agreement.filename(), "application/pdf", agreement.content(),
            tenantContext.getUserId(), null);
        engagement.setFulfilmentReference(reference.trim());
        engagement.setDirectBookingAgreementDocumentId(document.getId());
        engagement.setLifecycleStatus(ServiceEngagementStatus.CONTRACTED);
        ServiceEngagement saved = commercialPort.saveEngagement(engagement);
        track(event, packageId, engagementId, "DIRECT_BOOKING_CONFIRMED",
            saved.getName() + " booking agreement recorded");
        return saved;
    }

    private ServiceEngagement requireDirectBooking(UUID packageId, UUID engagementId) {
        ServiceEngagement engagement = commercialPort.lockEngagementByIdAndPackageId(
            engagementId, packageId).orElseThrow(() ->
                new NoSuchElementException("Service engagement not found."));
        if (!engagement.isActive()
            || engagement.getSourcingRoute() != ServiceSourcingRoute.DIRECT_BOOKING) {
            throw new IllegalStateException("This is not an active direct booking.");
        }
        return engagement;
    }

    private void validateBookingEvidence(BookingEvidence file) {
        if (file == null || file.content() == null || file.content().length < 5
            || file.content().length > 20 * 1024 * 1024) {
            throw new IllegalArgumentException("Attach a PDF smaller than 20 MB.");
        }
        if (file.filename() == null || !file.filename().toLowerCase(java.util.Locale.ROOT).endsWith(".pdf")
            || !new String(file.content(), 0, 5, java.nio.charset.StandardCharsets.US_ASCII).equals("%PDF-")) {
            throw new IllegalArgumentException("Only PDF documents are supported for booking evidence.");
        }
    }

    /** Accepts a service that uses a documented service-level completion check. */
    @Transactional
    public ServiceEngagement acceptServiceCompletion(
        String eventIdOrSlug,
        UUID packageId,
        UUID engagementId,
        String completionNote
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requireServiceExecutionPackage(event, packageId);
        ServiceEngagement engagement = commercialPort
            .findEngagementByIdAndPackageId(engagementId, packageId)
            .orElseThrow(() -> new NoSuchElementException("Service engagement not found."));
        if (completionNote == null || completionNote.isBlank()) {
            throw new IllegalArgumentException(
                "Record how the service-level completion check was met.");
        }
        if (engagement.getCompletionCheck() == null
            || engagement.getCompletionCheck().isBlank()) {
            throw new IllegalStateException(
                "This service has no service-level completion check.");
        }
        boolean hasLinkedDeliverables = commercialPort
            .findDeliverablesByPackageId(packageId)
            .stream()
            .anyMatch(item -> engagementId.equals(item.getServiceEngagementId()));
        if (hasLinkedDeliverables) {
            throw new IllegalStateException(
                "Accept or waive the linked deliverables to complete this service.");
        }
        if (engagement.getLifecycleStatus() != ServiceEngagementStatus.DELIVERED) {
            throw new IllegalStateException(
                "Mark the service delivered before confirming its completion check.");
        }
        engagement.setLifecycleStatus(ServiceEngagementStatus.ACCEPTED);
        engagement.setAcceptedAt(applicationTime.now());
        ServiceEngagement saved = commercialPort.saveEngagement(engagement);
        track(
            event,
            packageId,
            saved.getId(),
            "SERVICE_ENGAGEMENT_COMPLETION_ACCEPTED",
            saved.getName() + " completion check accepted: " + completionNote.trim()
        );
        return saved;
    }

    /**
     * Corrects the descriptive detail of a provider service already on a package.
     *
     * <p>This is deliberately separate from {@link #transitionEngagement}: that
     * method moves the service along its procurement lifecycle, whereas this one
     * fixes <em>what the service says</em> — a mistyped name, a sharpened brief,
     * a revised estimate, a moved readiness date — while leaving the lifecycle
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
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        ServiceEngagement engagement = commercialPort
            .lockEngagementByIdAndPackageId(engagementId, packageId)
            .orElseThrow(() -> new NoSuchElementException("Service engagement not found."));
        if (engagement.getLifecycleStatus() == ServiceEngagementStatus.CLOSED
            || engagement.getLifecycleStatus() == ServiceEngagementStatus.ACCEPTED
            || engagement.getLifecycleStatus() == ServiceEngagementStatus.CANCELLED) {
            throw new IllegalStateException(
                "An accepted, closed or cancelled provider service can no longer be edited.");
        }
        if (command.name() == null || command.name().isBlank()
            || command.brief() == null || command.brief().isBlank()) {
            throw new IllegalArgumentException("Engagement name and provider brief are required.");
        }
        boolean scopeChanged = !command.name().trim().equals(engagement.getName())
            || !command.brief().trim().equals(engagement.getBrief());
        if (scopeChanged && procurementPort.findActiveRfpByEngagementId(engagementId)
            .filter(rfp -> rfp.getStatus() != org.i19n.eventorch.modules.event.planning.domain.enums.ProcurementRfpStatus.DRAFT)
            .isPresent()) {
            throw new IllegalStateException("This service has an issued supplier request. Its name and brief cannot change while suppliers are working from that scope. Ask the Lead Planner to review the required change.");
        }
        UUID previousCoordinatorId = engagement.getCoordinatorPackageMemberId();
        ServiceSourcingRoute requestedRoute = command.sourcingRoute() == null
            ? engagement.getSourcingRoute() : command.sourcingRoute();
        if (requestedRoute == ServiceSourcingRoute.OTHER_ARRANGEMENT
            && engagement.getSourcingRoute() != ServiceSourcingRoute.OTHER_ARRANGEMENT) {
            throw unavailableOtherArrangement();
        }
        if (requestedRoute != engagement.getSourcingRoute()
            && (engagement.getLifecycleStatus() != ServiceEngagementStatus.NEED_IDENTIFIED
                && engagement.getLifecycleStatus() != ServiceEngagementStatus.BRIEF_READY
                || engagement.getDirectBookingStatus() != DirectBookingStatus.NONE
                || procurementPort.findActiveRfpByEngagementId(engagementId).isPresent())) {
            throw new IllegalStateException(
                "The sourcing route cannot change after supplier work has begun.");
        }
        PackageTaskOwner coordinator = requireServiceCoordinator(
            event,
            deliveryPackage,
            command.coordinatorPackageMemberId()
        );
        java.time.LocalDate serviceReadyBy = command.targetDeliveryDate() != null
            ? command.targetDeliveryDate()
            : engagement.getTargetDeliveryDate() != null
                ? engagement.getTargetDeliveryDate()
                : deliveryPackage.getTargetEndDate();
        validatePreparationDueDate(deliveryPackage, serviceReadyBy);
        validateServiceDeliverableDates(
            deliveryPackage, engagementId, serviceReadyBy, command.deliverables());
        validateActiveRfpDeadline(engagementId, serviceReadyBy);
        // Exclude this engagement's stored amount so a re-estimate is not counted twice.
        validateEstimateAgainstPackage(deliveryPackage, command.estimatedAmount(), engagementId);
        engagement.setName(command.name().trim());
        engagement.setBrief(command.brief().trim());
        engagement.setCompletionCheck(trimToNull(command.completionCheck()));
        engagement.setSourcingRoute(requestedRoute);
        engagement.setEstimatedAmount(command.estimatedAmount());
        engagement.setCoordinatorPackageMemberId(coordinator.packageMember().getId());
        engagement.setTargetDeliveryDate(serviceReadyBy);
        if (command.scheduleWindow() != null) {
            engagement.setScheduleWindow(command.scheduleWindow());
        }
        ServiceEngagement saved = commercialPort.saveEngagement(engagement);
        refreshPackageEventCoverage(deliveryPackage);
        saveServiceDeliverables(
            eventIdOrSlug, packageId, saved.getId(), command.deliverables(), true);
        track(
            event,
            packageId,
            saved.getId(),
            "SERVICE_ENGAGEMENT_UPDATED",
            "Provider service details updated: " + saved.getName()
        );
        if (!coordinator.packageMember().getId().equals(previousCoordinatorId)) {
            notifyPackageAssignment(
                event,
                deliveryPackage,
                coordinator.eventTeamMember(),
                "SERVICE_COORDINATION_ASSIGNED",
                "Provider service assigned to you",
                saved.getName()
            );
        }
        return saved;
    }

    private IllegalStateException unavailableOtherArrangement() {
        return new IllegalStateException(
            "Other arrangement is unavailable because supporting documents cannot be stored. "
                + "Choose supplier quotes or direct booking.");
    }

    /** Saves service and output definitions in the caller's transaction. */
    private void saveServiceDeliverables(
        String eventIdOrSlug,
        UUID packageId,
        UUID engagementId,
        List<ServiceDeliverableCommand> deliverables,
        boolean allowUpdates
    ) {
        if (deliverables == null) return;
        Set<UUID> updatedIds = new HashSet<>();
        for (ServiceDeliverableCommand item : deliverables) {
            if (item == null) {
                throw new IllegalArgumentException("A service deliverable is required.");
            }
            if (item.id() == null) {
                createDeliverable(eventIdOrSlug, packageId, new CreateDeliverableCommand(
                    engagementId, item.name(), item.description(), item.acceptanceCriteria(),
                    item.ownerPackageMemberId(), item.dueDate(), item.timingProfile(),
                    item.deemedAcceptanceEnabled(), item.deemedAcceptanceDays()));
                continue;
            }
            if (!allowUpdates || !updatedIds.add(item.id())) {
                throw new IllegalArgumentException("Invalid service deliverable update.");
            }
            PackageDeliverable existing = requireDeliverable(packageId, item.id());
            if (!engagementId.equals(existing.getServiceEngagementId())) {
                throw new IllegalArgumentException(
                    "The deliverable does not belong to this provider service.");
            }
            updateDeliverable(eventIdOrSlug, packageId, item.id(),
                new UpdateDeliverableCommand(
                    engagementId, item.name(), item.description(), item.acceptanceCriteria(),
                    item.ownerPackageMemberId(), item.dueDate(), item.timingProfile(),
                    item.deemedAcceptanceEnabled(), item.deemedAcceptanceDays()));
        }
    }

    /**
     * A service cannot be marked ready before any output it must hand over.
     * When editing a service, validate the complete effective output set: the
     * edit command contains only changed rows, so unchanged and already
     * submitted outputs still constrain the service date.
     */
    private void validateServiceDeliverableDates(
        DeliveryPackage deliveryPackage,
        UUID engagementId,
        java.time.LocalDate serviceReadyBy,
        List<ServiceDeliverableCommand> changes
    ) {
        List<ServiceDeliverableCommand> requestedChanges = changes == null
            ? List.of() : changes;
        for (PackageDeliverable existing : commercialPort
            .findDeliverablesByPackageId(deliveryPackage.getId())) {
            if (!engagementId.equals(existing.getServiceEngagementId())
                || existing.getStatus() == PackageDeliverableStatus.WAIVED) {
                continue;
            }
            ServiceDeliverableCommand change = requestedChanges.stream()
                .filter(item -> item != null && existing.getId().equals(item.id()))
                .findFirst()
                .orElse(null);
            java.time.LocalDate dueDate = change == null
                ? existing.getDueDate() : change.dueDate();
            validateServiceDeliverableDate(serviceReadyBy, dueDate);
        }
        validateNewServiceDeliverableDates(serviceReadyBy, requestedChanges.stream()
            .filter(item -> item != null && item.id() == null)
            .map(ServiceDeliverableCommand::dueDate)
            .toList());
    }

    private void validateServiceDeliverableDates(
        java.time.LocalDate serviceReadyBy,
        List<ServiceDeliverableCommand> deliverables
    ) {
        if (deliverables == null) return;
        for (ServiceDeliverableCommand item : deliverables) {
            if (item == null) {
                throw new IllegalArgumentException("A service deliverable is required.");
            }
            validateServiceDeliverableDate(serviceReadyBy, item.dueDate());
        }
    }

    private void validateNewServiceDeliverableDates(
        java.time.LocalDate serviceReadyBy,
        List<java.time.LocalDate> dueDates
    ) {
        for (java.time.LocalDate dueDate : dueDates) {
            validateServiceDeliverableDate(serviceReadyBy, dueDate);
        }
    }

    private void validateServiceDeliverableDate(
        java.time.LocalDate serviceReadyBy,
        java.time.LocalDate deliverableDueDate
    ) {
        if (deliverableDueDate != null && serviceReadyBy != null
            && deliverableDueDate.isAfter(serviceReadyBy)) {
            throw new IllegalArgumentException(
                "A service deliverable must be due on or before the service ready-by date.");
        }
    }

    private java.time.LocalDate serviceReadyBy(
        DeliveryPackage deliveryPackage,
        ServiceEngagement engagement
    ) {
        return engagement.getTargetDeliveryDate() == null
            ? deliveryPackage.getTargetEndDate()
            : engagement.getTargetDeliveryDate();
    }

    /** Assigns a service coordinator without requiring unrelated service fields. */
    @Transactional
    public ServiceEngagement assignEngagementCoordinator(
        String eventIdOrSlug,
        UUID packageId,
        UUID engagementId,
        UUID coordinatorPackageMemberId
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        ServiceEngagement engagement = commercialPort
            .findEngagementByIdAndPackageId(engagementId, packageId)
            .orElseThrow(() -> new NoSuchElementException("Service engagement not found."));
        if (engagement.getLifecycleStatus() == ServiceEngagementStatus.CLOSED
            || engagement.getLifecycleStatus() == ServiceEngagementStatus.ACCEPTED
            || engagement.getLifecycleStatus() == ServiceEngagementStatus.CANCELLED) {
            throw new IllegalStateException(
                "An accepted, closed or cancelled provider service keeps its recorded coordinator.");
        }
        UUID previousCoordinatorId = engagement.getCoordinatorPackageMemberId();
        PackageTaskOwner coordinator = requireServiceCoordinator(
            event, deliveryPackage, coordinatorPackageMemberId);
        engagement.setCoordinatorPackageMemberId(coordinator.packageMember().getId());
        ServiceEngagement saved = commercialPort.saveEngagement(engagement);
        track(
            event,
            packageId,
            saved.getId(),
            "SERVICE_ENGAGEMENT_COORDINATOR_CHANGED",
            "Provider coordination assigned: " + saved.getName()
        );
        if (!coordinator.packageMember().getId().equals(previousCoordinatorId)) {
            notifyPackageAssignment(
                event,
                deliveryPackage,
                coordinator.eventTeamMember(),
                "SERVICE_COORDINATION_ASSIGNED",
                "Provider service assigned to you",
                saved.getName()
            );
        }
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
        DeliveryPackage deliveryPackage = requireServiceExecutionPackage(event, packageId);
        ServiceEngagement engagement = commercialPort
            .findEngagementByIdAndPackageId(engagementId, packageId)
            .orElseThrow(() -> new NoSuchElementException("Service engagement not found."));
        if (engagement.getLifecycleStatus() == ServiceEngagementStatus.CLOSED
            || engagement.getLifecycleStatus() == ServiceEngagementStatus.ACCEPTED
            || engagement.getLifecycleStatus() == ServiceEngagementStatus.CANCELLED) {
            throw new IllegalStateException("A completed provider service cannot be cancelled.");
        }
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("Explain why this provider service is cancelled.");
        }
        engagement.setLifecycleStatus(ServiceEngagementStatus.CANCELLED);
        engagement.setActive(false);
        ServiceEngagement saved = commercialPort.saveEngagement(engagement);
        refreshPackageEventCoverage(deliveryPackage);
        track(
            event,
            packageId,
            saved.getId(),
            "SERVICE_ENGAGEMENT_CANCELLED",
            saved.getName() + " cancelled: " + reason.trim()
        );
        return saved;
    }

    /** Keeps the package's stored summary in step with its active service phases. */
    private void refreshPackageEventCoverage(DeliveryPackage deliveryPackage) {
        var coverage = PackageEventCoverage.fromServices(
            commercialPort.findActiveEngagementsByPackageId(deliveryPackage.getId()));
        if (deliveryPackage.getScheduleWindow() != coverage) {
            deliveryPackage.setScheduleWindow(coverage);
            commercialPort.savePackage(deliveryPackage);
        }
    }

    /** Creates an inspectable output with explicit acceptance criteria. */
    @Transactional
    public PackageDeliverable createDeliverable(
        String eventIdOrSlug,
        UUID packageId,
        CreateDeliverableCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        if (command.name() == null || command.name().isBlank()
            || command.acceptanceCriteria() == null
            || command.acceptanceCriteria().isBlank()) {
            throw new IllegalArgumentException(
                "Deliverable name and acceptance criteria are required.");
        }
        PackageTaskOwner owner = requirePackageTaskOwner(
            event,
            deliveryPackage,
            command.ownerPackageMemberId()
        );
        validatePreparationDueDate(deliveryPackage, command.dueDate());
        if (command.serviceEngagementId() != null) {
            ServiceEngagement engagement = commercialPort.lockEngagementByIdAndPackageId(
                    command.serviceEngagementId(),
                    deliveryPackage.getId())
                .orElseThrow(() -> new IllegalArgumentException(
                    "Service engagement does not belong to this package."));
            validateServiceDeliverableDate(
                serviceReadyBy(deliveryPackage, engagement), command.dueDate());
        }
        PackageDeliverable deliverable = new PackageDeliverable();
        deliverable.setDeliveryPackageId(deliveryPackage.getId());
        deliverable.setServiceEngagementId(command.serviceEngagementId());
        deliverable.setName(command.name().trim());
        deliverable.setDescription(trimToNull(command.description()));
        deliverable.setAcceptanceCriteria(command.acceptanceCriteria().trim());
        deliverable.setOwnerPackageMemberId(owner.packageMember().getId());
        deliverable.setDueDate(command.dueDate());
        // Timing + deemed-acceptance config, defaulted when the caller omits them:
        // pre-event timing and human review; the five-day window applies only
        // if auto-accept is explicitly enabled.
        deliverable.setTimingProfile(
            command.timingProfile() == null
                ? PackageScheduleWindow.PRE_EVENT
                : command.timingProfile());
        deliverable.setDeemedAcceptanceEnabled(
            Boolean.TRUE.equals(command.deemedAcceptanceEnabled()));
        deliverable.setDeemedAcceptanceDays(
            command.deemedAcceptanceDays() == null || command.deemedAcceptanceDays() < 1
                ? 5
                : command.deemedAcceptanceDays());
        PackageDeliverable saved = commercialPort.saveDeliverable(deliverable);
        track(
            event,
            packageId,
            saved.getId(),
            "PACKAGE_DELIVERABLE_CREATED",
            "Deliverable defined: " + saved.getName()
        );
        notifyPackageAssignment(
            event,
            deliveryPackage,
            owner.eventTeamMember(),
            "OUTPUT_ASSIGNED",
            "Output assigned to you",
            saved.getName()
        );
        return saved;
    }

    /**
     * Corrects the definition of an unfinished output while preserving its
     * lifecycle and review history.
     */
    @Transactional
    public PackageDeliverable updateDeliverable(
        String eventIdOrSlug,
        UUID packageId,
        UUID deliverableId,
        UpdateDeliverableCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        PackageDeliverable deliverable = requireDeliverable(packageId, deliverableId);
        if (deliverable.getStatus() == PackageDeliverableStatus.ACCEPTED
            || deliverable.getStatus() == PackageDeliverableStatus.WAIVED
            || deliverable.getStatus() == PackageDeliverableStatus.SUBMITTED) {
            throw new IllegalStateException(
                "A submitted or settled deliverable can no longer be edited.");
        }
        if (command.name() == null || command.name().isBlank()
            || command.acceptanceCriteria() == null || command.acceptanceCriteria().isBlank()) {
            throw new IllegalArgumentException(
                "Deliverable name and acceptance criteria are required.");
        }
        if (command.deemedAcceptanceDays() == null || command.deemedAcceptanceDays() < 1) {
            throw new IllegalArgumentException("Deemed acceptance days must be at least 1.");
        }
        if (command.serviceEngagementId() != null) {
            ServiceEngagement engagement = commercialPort.lockEngagementByIdAndPackageId(
                    command.serviceEngagementId(), packageId)
                .orElseThrow(() -> new IllegalArgumentException(
                    "Service engagement does not belong to this package."));
            validateServiceDeliverableDate(
                serviceReadyBy(deliveryPackage, engagement), command.dueDate());
        }
        UUID previousOwnerId = deliverable.getOwnerPackageMemberId();
        PackageTaskOwner owner = requirePackageTaskOwner(
            event, deliveryPackage, command.ownerPackageMemberId());
        validatePreparationDueDate(deliveryPackage, command.dueDate());
        deliverable.setServiceEngagementId(command.serviceEngagementId());
        deliverable.setName(command.name().trim());
        deliverable.setDescription(trimToNull(command.description()));
        deliverable.setAcceptanceCriteria(command.acceptanceCriteria().trim());
        deliverable.setOwnerPackageMemberId(owner.packageMember().getId());
        deliverable.setDueDate(command.dueDate());
        deliverable.setTimingProfile(command.timingProfile());
        deliverable.setDeemedAcceptanceEnabled(command.deemedAcceptanceEnabled());
        deliverable.setDeemedAcceptanceDays(command.deemedAcceptanceDays());
        PackageDeliverable saved = commercialPort.saveDeliverable(deliverable);
        track(
            event,
            packageId,
            saved.getId(),
            "PACKAGE_DELIVERABLE_UPDATED",
            "Deliverable definition updated: " + saved.getName()
        );
        if (!owner.packageMember().getId().equals(previousOwnerId)) {
            notifyPackageAssignment(
                event,
                deliveryPackage,
                owner.eventTeamMember(),
                "OUTPUT_ASSIGNED",
                "Output assigned to you",
                saved.getName()
            );
        }
        return saved;
    }

    /** Removes only an unstarted definition; the removal itself remains in package activity. */
    @Transactional
    public void removeDraftDeliverable(
        String eventIdOrSlug,
        UUID packageId,
        UUID deliverableId
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requireMutablePackage(event, packageId);
        PackageDeliverable deliverable = requireDeliverable(packageId, deliverableId);
        if (deliverable.getStatus() != PackageDeliverableStatus.DEFINED) {
            throw new IllegalStateException(
                "Only an unstarted deliverable can be removed. Waive it with a reason if it is no longer required.");
        }
        String removedName = deliverable.getName();
        commercialPort.deleteDeliverable(deliverable);
        track(
            event,
            packageId,
            deliverableId,
            "PACKAGE_DELIVERABLE_REMOVED",
            "Unstarted deliverable removed: " + removedName
        );
    }

    /** Accepts an output explicitly; package acceptance later checks all outputs. */
    @Transactional
    public PackageDeliverable acceptDeliverable(
        String eventIdOrSlug,
        UUID packageId,
        UUID deliverableId
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireServiceExecutionPackage(event, packageId);
        PackageDeliverable deliverable = requireDeliverable(packageId, deliverableId);
        requirePackageTaskOwner(
            event,
            deliveryPackage,
            deliverable.getOwnerPackageMemberId()
        );
        validateDeliverableTransition(
            deliverable.getStatus(), PackageDeliverableStatus.ACCEPTED);
        deliverable.setStatus(PackageDeliverableStatus.ACCEPTED);
        deliverable.setAcceptedBy(tenantContext.getUserId());
        deliverable.setAcceptedAt(applicationTime.now());
        deliverable.setAcceptanceMethod(DeliverableAcceptanceMethod.EXPLICIT);
        PackageDeliverable saved = commercialPort.saveDeliverable(deliverable);
        track(
            event,
            packageId,
            saved.getId(),
            "PACKAGE_DELIVERABLE_ACCEPTED",
            "Deliverable accepted: " + saved.getName()
        );
        advanceLifecycle.onDeliverableSettled(event, saved, tenantContext.getUserId());
        return saved;
    }

    /** Starts or resumes preparation of an assigned package output. */
    @Transactional
    public PackageDeliverable startDeliverable(
        String eventIdOrSlug,
        UUID packageId,
        UUID deliverableId
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireServiceExecutionPackage(event, packageId);
        PackageDeliverable deliverable = requireDeliverable(packageId, deliverableId);
        requirePackageTaskOwner(
            event,
            deliveryPackage,
            deliverable.getOwnerPackageMemberId()
        );
        validateDeliverableTransition(
            deliverable.getStatus(), PackageDeliverableStatus.IN_PROGRESS);
        deliverable.setStatus(PackageDeliverableStatus.IN_PROGRESS);
        PackageDeliverable saved = commercialPort.saveDeliverable(deliverable);
        track(
            event,
            packageId,
            saved.getId(),
            "PACKAGE_DELIVERABLE_WORK_STARTED",
            "Work started on deliverable: " + saved.getName()
        );
        return saved;
    }

    /** Reassigns preparation of an unfinished output within its package team. */
    @Transactional
    public PackageDeliverable assignDeliverableOwner(
        String eventIdOrSlug,
        UUID packageId,
        UUID deliverableId,
        UUID ownerPackageMemberId
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        PackageDeliverable deliverable = requireDeliverable(packageId, deliverableId);
        if (deliverable.getStatus() == PackageDeliverableStatus.ACCEPTED
            || deliverable.getStatus() == PackageDeliverableStatus.WAIVED) {
            throw new IllegalStateException(
                "An accepted or waived deliverable keeps its recorded owner."
            );
        }
        PackageTaskOwner owner = requirePackageTaskOwner(
            event,
            deliveryPackage,
            ownerPackageMemberId
        );
        deliverable.setOwnerPackageMemberId(owner.packageMember().getId());
        PackageDeliverable saved = commercialPort.saveDeliverable(deliverable);
        track(
            event,
            packageId,
            saved.getId(),
            "PACKAGE_DELIVERABLE_OWNER_CHANGED",
            "Deliverable responsibility reassigned: " + saved.getName()
        );
        notifyPackageAssignment(
            event,
            deliveryPackage,
            owner.eventTeamMember(),
            "OUTPUT_ASSIGNED",
            "Output assigned to you",
            saved.getName()
        );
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
        DeliveryPackage deliveryPackage = requireServiceExecutionPackage(event, packageId);
        PackageDeliverable deliverable = requireDeliverable(packageId, deliverableId);
        if (deliverable.getStatus() == PackageDeliverableStatus.SUBMITTED) {
            throw new IllegalStateException(
                "This deliverable is already submitted and awaiting review.");
        }
        PackageTaskOwner owner = requirePackageTaskOwner(
            event,
            deliveryPackage,
            deliverable.getOwnerPackageMemberId()
        );
        if (!owner.eventTeamMember().getUserId().equals(tenantContext.getUserId())) {
            throw new AccessDeniedException(
                "Only the assigned output owner can mark this deliverable submitted."
            );
        }
        validateDeliverableTransition(
            deliverable.getStatus(), PackageDeliverableStatus.SUBMITTED);
        deliverable.setStatus(PackageDeliverableStatus.SUBMITTED);
        deliverable.setSubmittedAt(applicationTime.now());
        PackageDeliverable saved = commercialPort.saveDeliverable(deliverable);
        track(
            event,
            packageId,
            saved.getId(),
            "PACKAGE_DELIVERABLE_SUBMITTED",
            "Deliverable submitted for review: " + saved.getName()
        );
        return saved;
    }

    /**
     * Records a provider's evidence submission while keeping the same
     * deliverable transition and package activity rules as planner submission.
     */
    @Transactional
    public PackageDeliverable submitDeliverableForProvider(
        String eventIdOrSlug,
        UUID packageId,
        UUID deliverableId,
        UUID providerId,
        String evidenceUrl,
        String note
    ) {
        Event event = requireEvent(eventIdOrSlug);
        requireServiceExecutionPackage(event, packageId);
        PackageDeliverable deliverable = requireDeliverable(packageId, deliverableId);
        if (deliverable.getStatus() == PackageDeliverableStatus.SUBMITTED) {
            throw new IllegalStateException(
                "This deliverable is already submitted and awaiting review.");
        }
        if (deliverable.getServiceEngagementId() == null) {
            throw new IllegalStateException("Only provider-owned deliverables can be submitted from the vendor portal.");
        }
        ServiceEngagement engagement = commercialPort.findEngagementByIdAndPackageId(
                deliverable.getServiceEngagementId(), packageId)
            .orElseThrow(() -> new IllegalArgumentException("Provider service for this deliverable was not found."));
        if (!providerId.equals(engagement.getProviderId()) || !isProviderDeliveryActive(engagement.getLifecycleStatus())) {
            throw new IllegalArgumentException("This deliverable is not assigned to the vendor portal provider.");
        }
        if ((evidenceUrl == null || evidenceUrl.isBlank()) && (note == null || note.isBlank())) {
            throw new IllegalArgumentException("Add an evidence link or explain the handover in a note.");
        }
        validateDeliverableTransition(deliverable.getStatus(), PackageDeliverableStatus.SUBMITTED);
        deliverable.setStatus(PackageDeliverableStatus.SUBMITTED);
        deliverable.setSubmittedAt(applicationTime.now());
        deliverable.setSubmissionEvidenceUrl(trimToNull(evidenceUrl));
        deliverable.setSubmissionNote(trimToNull(note));
        PackageDeliverable saved = commercialPort.saveDeliverable(deliverable);
        track(
            event,
            packageId,
            saved.getId(),
            "PACKAGE_DELIVERABLE_SUBMITTED",
            "Provider submitted delivery evidence: " + saved.getName()
        );
        return saved;
    }

    /** Identifies engagement states in which the provider may hand over work. */
    private boolean isProviderDeliveryActive(ServiceEngagementStatus status) {
        return status == ServiceEngagementStatus.AWARDED
            || status == ServiceEngagementStatus.CONTRACTED
            || status == ServiceEngagementStatus.IN_DELIVERY
            || status == ServiceEngagementStatus.DELIVERED;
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
        requireServiceExecutionPackage(event, packageId);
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
            packageId,
            saved.getId(),
            "PACKAGE_DELIVERABLE_CHANGES_REQUESTED",
            "Changes requested on " + saved.getName() + ": " + reason.trim()
        );
        notifyDeliverableOwnerOfRequestedChanges(event, saved, reason.trim());
        return saved;
    }

    /** Sends the review feedback directly to the active user who owns the output. */
    private void notifyDeliverableOwnerOfRequestedChanges(
        Event event,
        PackageDeliverable deliverable,
        String reason
    ) {
        if (deliverable.getOwnerPackageMemberId() == null) {
            return;
        }
        commercialPort.findActivePackageTeamMember(
                deliverable.getDeliveryPackageId(),
                deliverable.getOwnerPackageMemberId())
            .flatMap(member -> teamMemberPort.findTeamMemberByIdAndEventId(
                member.getTeamMemberId(), event.getId()))
            .map(EventTeamMember::getUserId)
            .filter(java.util.Objects::nonNull)
            .ifPresent(ownerUserId -> collaborationService.notifyUser(
                event,
                ownerUserId,
                tenantContext.getUserId(),
                "PACKAGE_DELIVERABLE_CHANGES_REQUESTED",
                "Changes requested: " + deliverable.getName(),
                reason,
                "PACKAGE_DELIVERABLE",
                deliverable.getId()
            ));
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
        requireServiceExecutionPackage(event, packageId);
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
            packageId,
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
            case CHANGES_REQUIRED -> EnumSet.of(
                PackageDeliverableStatus.IN_PROGRESS, PackageDeliverableStatus.SUBMITTED);
            case ACCEPTED, WAIVED -> EnumSet.noneOf(PackageDeliverableStatus.class);
        };
        if (!allowed.contains(target)) {
            throw new IllegalStateException(
                "Deliverable cannot move from " + current + " to " + target + ".");
        }
    }

    /**
     * Creates a real Task beneath the package. Unlike the abandoned sibling
     * rule, this lets internal planning work support an external engagement.
     */
    @Transactional
    public Task createTask(
        String eventIdOrSlug,
        UUID packageId,
        CreatePackageTaskCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requireMutablePackage(event, packageId);
        if (command.title() == null || command.title().isBlank()) {
            throw new IllegalArgumentException("Task title is required.");
        }
        java.time.LocalDate dueDate = command.dueDate() == null
            ? deliveryPackage.getTargetEndDate()
            : command.dueDate();
        if (dueDate == null) {
            throw new IllegalArgumentException(
                "Set the package readiness window before scheduling a task.");
        }
        validatePreparationDueDate(deliveryPackage, dueDate);
        PackageTaskOwner assignee = command.assignedPackageMemberId() == null
            ? null
            : requirePackageTaskOwner(
                event,
                deliveryPackage,
                command.assignedPackageMemberId()
            );
        UUID taskContextId = UUID.randomUUID();
        Task saved = collaborationService.synchronizeTask(
            new EventCollaborationService.TaskProjection(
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
                assignee == null ? null : assignee.eventTeamMember().getUserId(),
                assignee == null ? null : assignee.packageMember().getId(),
                tenantContext.getUserId(),
                dueDate,
                null
            )
        );
        track(
            event,
            packageId,
            saved.getContextId(),
            "PACKAGE_TASK_CREATED",
            "Package task created: " + saved.getTitle()
        );
        if (assignee != null) {
            notifyPackageAssignment(
                event,
                deliveryPackage,
                assignee.eventTeamMember(),
                "TASK_ASSIGNED",
                "Package task assigned to you",
                saved.getTitle()
            );
        }
        return saved;
    }

    /** Sends one actionable assignment to the person who owns this package work. */
    private void notifyPackageAssignment(
        Event event,
        DeliveryPackage deliveryPackage,
        EventTeamMember assignee,
        String type,
        String title,
        String workName
    ) {
        // Owner and coordinator selections are proposed while the package is
        // being planned. Confirmation sends the team its release handoff.
        if (!deliveryPackage.getLifecycleStatus().releasesAssignedWork()) return;
        collaborationService.notifyUser(
            event,
            assignee.getUserId(),
            tenantContext.getUserId(),
            type,
            title,
            deliveryPackage.getName() + " · " + workName,
            PACKAGE_ENTITY,
            deliveryPackage.getId()
        );
    }

    /** Resolves the exact package membership submitted by a task assignment. */
    private PackageTaskOwner requirePackageTaskOwner(
        Event event,
        DeliveryPackage deliveryPackage,
        UUID packageMemberId
    ) {
        if (packageMemberId == null) {
            throw new IllegalArgumentException(
                "Choose an active package-team member to own this responsibility."
            );
        }
        return requireAcceptedPackageMember(
            event,
            deliveryPackage,
            packageMemberId,
            false
        );
    }

    /** Resolves the Accountable or Responsible member coordinating a service. */
    private PackageTaskOwner requireServiceCoordinator(
        Event event,
        DeliveryPackage deliveryPackage,
        UUID packageMemberId
    ) {
        if (packageMemberId == null) {
            throw new IllegalArgumentException(
                "Choose an accountable or responsible package member to coordinate this service."
            );
        }
        return requireAcceptedPackageMember(
            event,
            deliveryPackage,
            packageMemberId,
            true
        );
    }

    /** Resolves one accepted event user through their active package responsibility. */
    private PackageTaskOwner requireAcceptedPackageMember(
        Event event,
        DeliveryPackage deliveryPackage,
        UUID packageMemberId,
        boolean serviceCoordinator
    ) {
        PackageTeamMember packageMember = commercialPort
            .findActivePackageTeamMember(deliveryPackage.getId(), packageMemberId)
            .orElseThrow(() -> new IllegalArgumentException(
                "Choose an active member of this package delivery team."));
        boolean allowed = serviceCoordinator
            ? packageMember.getRole() == PackageTeamRole.ACCOUNTABLE
                || packageMember.getRole() == PackageTeamRole.RESPONSIBLE
            : packageMember.getRole().canOwnTask();
        if (!allowed) {
            throw new IllegalArgumentException(
                serviceCoordinator
                    ? "A service coordinator must be Accountable or Responsible for this package."
                    : "Reviewers and observers cannot own package responsibilities."
            );
        }
        EventTeamMember eventTeamMember = teamMemberPort
            .findTeamMemberByIdAndEventId(packageMember.getTeamMemberId(), event.getId())
            .orElseThrow(() -> new IllegalStateException(
                "This package membership no longer belongs to the event team."));
        if (eventTeamMember.getUserId() == null) {
            throw new IllegalArgumentException(
                "This package member must accept their event invitation before work can be assigned to them."
            );
        }
        return new PackageTaskOwner(packageMember, eventTeamMember);
    }

    /** Emits a standard event activity for package delivery mutations. */
    private void track(
        Event event,
        UUID packageId,
        UUID entityId,
        String type,
        String summary
    ) {
        String entityType = type.startsWith("SERVICE_ENGAGEMENT")
            ? "SERVICE_ENGAGEMENT"
            : type.startsWith("PACKAGE_DELIVERABLE")
                ? "PACKAGE_DELIVERABLE"
                : PACKAGE_TASK;
        collaborationService.trackPackageActivity(
            event.getOrganizationId(),
            event.getId(),
            packageId,
            type,
            entityType,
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

    /** Keeps the approved package baseline fixed. Execution transitions use
     * requireServiceExecutionPackage instead, so an approved plan can be delivered.
     */
    private DeliveryPackage requireMutablePackage(Event event, UUID packageId) {
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        if (deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.READY
            || deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.ACTIVE
            || deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.DELIVERED
            || deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.ACCEPTED) {
            throw new IllegalStateException(
                "The approved plan is locked. Reopen the package before changing its planning data."
            );
        }
        if (deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CANCELLED
            || deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CLOSED) {
            throw new IllegalStateException(
                "Archived or closed packages cannot be changed."
            );
        }
        return deliveryPackage;
    }

    /** The approved baseline stays fixed while its existing services and outputs can execute. */
    private DeliveryPackage requireServiceExecutionPackage(Event event, UUID packageId) {
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        if (deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CANCELLED
            || deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CLOSED) {
            throw new IllegalStateException("Archived or closed packages cannot be changed.");
        }
        return deliveryPackage;
    }

    private boolean isPreAwardStatus(ServiceEngagementStatus status) {
        return status == ServiceEngagementStatus.NEED_IDENTIFIED
            || status == ServiceEngagementStatus.BRIEF_READY
            || status == ServiceEngagementStatus.SOURCING
            || status == ServiceEngagementStatus.QUOTES_RECEIVED
            || status == ServiceEngagementStatus.RECOMMENDED
            || status == ServiceEngagementStatus.AWARD_PENDING;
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

    /** Keeps service, task, and output readiness dates inside the package window. */
    private void validatePreparationDueDate(
        DeliveryPackage deliveryPackage,
        java.time.LocalDate dueDate
    ) {
        if (dueDate == null) return;
        java.time.LocalDate eventStart = eventPort.findEventById(deliveryPackage.getEventId())
            .map(Event::getStartDate)
            .orElse(null);
        if (eventStart == null) {
            throw new IllegalArgumentException(
                "Set the event start date before scheduling package readiness work.");
        }
        if (!dueDate.isBefore(eventStart)) {
            throw new IllegalArgumentException(
                "Service, task, and output readiness dates must be before the event starts.");
        }
        java.time.LocalDate preparationStart = deliveryPackage.getTargetStartDate();
        java.time.LocalDate readyBy = deliveryPackage.getTargetEndDate();
        if (preparationStart == null || readyBy == null) {
            throw new IllegalArgumentException(
                "Set the package preparation window before scheduling its work.");
        }
        if (dueDate.isBefore(preparationStart) || dueDate.isAfter(readyBy)) {
            throw new IllegalArgumentException(
                "Service, task, and output dates must be inside the package preparation window.");
        }
    }

    /** Prevents moving a service ready-by date ahead of its supplier response deadline. */
    private void validateActiveRfpDeadline(
        UUID engagementId,
        java.time.LocalDate serviceReadyBy
    ) {
        procurementPort.findActiveRfpByEngagementId(engagementId)
            .map(item -> item.getResponseDeadline())
            .filter(deadline -> deadline != null && deadline.isAfter(serviceReadyBy))
            .ifPresent(deadline -> {
                throw new IllegalArgumentException(
                    "Move the supplier response deadline on or before the service ready-by date before changing this service.");
            });
    }

    /** Keeps active supplier response deadlines within a revised package readiness window. */
    public void validatePackageRfpDeadlines(
        DeliveryPackage deliveryPackage,
        java.time.LocalDate preparationStart,
        java.time.LocalDate packageReadyBy
    ) {
        boolean outsideWindow = commercialPort
            .findActiveEngagementsByPackageId(deliveryPackage.getId()).stream()
            .anyMatch(engagement -> procurementPort
                .findActiveRfpByEngagementId(engagement.getId())
                .map(item -> item.getResponseDeadline())
                .filter(deadline -> deadline != null
                    && (preparationStart == null || packageReadyBy == null
                        || deadline.isBefore(preparationStart)
                        || deadline.isAfter(packageReadyBy)
                        || engagement.getTargetDeliveryDate() == null
                        || deadline.isAfter(engagement.getTargetDeliveryDate())))
                .isPresent());
        if (outsideWindow) {
            throw new IllegalArgumentException(
                "Move supplier response deadlines inside the package and service readiness windows before changing the package dates.");
        }
    }

    /** Input for opening an external provider relationship beneath a package. */
    public record CreateEngagementCommand(
        String name,
        String brief,
        String completionCheck,
        ServiceSourcingRoute sourcingRoute,
        BigDecimal estimatedAmount,
        ServiceEngagementStatus status,
        UUID providerId,
        UUID coordinatorPackageMemberId,
        java.time.LocalDate targetDeliveryDate,
        PackageScheduleWindow scheduleWindow,
        List<ServiceDeliverableCommand> deliverables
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
        String completionCheck,
        ServiceSourcingRoute sourcingRoute,
        BigDecimal estimatedAmount,
        UUID coordinatorPackageMemberId,
        java.time.LocalDate targetDeliveryDate,
        PackageScheduleWindow scheduleWindow,
        List<ServiceDeliverableCommand> deliverables
    ) {}

    /** One new or existing output submitted as part of a provider-service form. */
    public record ServiceDeliverableCommand(
        UUID id,
        String name,
        String description,
        String acceptanceCriteria,
        UUID ownerPackageMemberId,
        java.time.LocalDate dueDate,
        PackageScheduleWindow timingProfile,
        Boolean deemedAcceptanceEnabled,
        Integer deemedAcceptanceDays
    ) {}

    /**
     * Input for defining a package output and how it will be accepted. The three
     * timing/deemed fields are nullable so callers may omit them and take the
     * defaults applied in {@link #createDeliverable} (pre-event, human review;
     * the five-day window applies only if auto-accept is explicitly enabled).
     */
    public record CreateDeliverableCommand(
        UUID serviceEngagementId,
        String name,
        String description,
        String acceptanceCriteria,
        UUID ownerPackageMemberId,
        java.time.LocalDate dueDate,
        PackageScheduleWindow timingProfile,
        Boolean deemedAcceptanceEnabled,
        Integer deemedAcceptanceDays
    ) {}

    /** Input for correcting an unfinished package output's definition. */
    public record UpdateDeliverableCommand(
        UUID serviceEngagementId,
        String name,
        String description,
        String acceptanceCriteria,
        UUID ownerPackageMemberId,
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
        UUID assignedPackageMemberId,
        java.time.LocalDate dueDate
    ) {}

    /** Keeps package authority and the linked My Work recipient together. */
    private record PackageTaskOwner(
        PackageTeamMember packageMember,
        EventTeamMember eventTeamMember
    ) {}
}
