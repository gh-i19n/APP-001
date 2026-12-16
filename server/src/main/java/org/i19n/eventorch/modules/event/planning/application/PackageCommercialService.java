package org.i19n.eventorch.modules.event.planning.application;

import org.springframework.beans.factory.annotation.Autowired;
import org.i19n.eventorch.modules.event.planning.application.collaboration.EventCollaborationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.CommercialPositionCalculator;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
import org.i19n.eventorch.modules.event.planning.application.port.EventCollaborationPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBudget;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialLedgerEntry;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageAllocation;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerEntryType;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageBudgetTreatment;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageTeamRole;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.shared.TenantContext;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.springframework.stereotype.Service;
import tools.jackson.databind.node.JsonNodeFactory;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Objects;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Owns package allocations and append-only commercial facts. Every total is
 * validated through the canonical CommercialPositionCalculator.
 */
@Service
public class PackageCommercialService {

    private static final String PACKAGE_ENTITY = "DELIVERY_PACKAGE";
    private static final String LEDGER_ENTITY = "COMMERCIAL_LEDGER_ENTRY";

    private final CoordinationCommercialPort commercialPort;
    private final EventCollaborationPort eventPort;
    private final EventCollaborationService collaborationService;
    private final CommercialPositionCalculator positionCalculator;
    private final TenantContext tenantContext;
    private final ApplicationTime applicationTime;

    @Autowired
    public PackageCommercialService(
        CoordinationCommercialPort commercialPort,
        EventCollaborationPort eventPort,
        EventCollaborationService collaborationService,
        CommercialPositionCalculator positionCalculator,
        TenantContext tenantContext,
        ApplicationTime applicationTime
    ) {
        this.commercialPort = commercialPort;
        this.eventPort = eventPort;
        this.collaborationService = collaborationService;
        this.positionCalculator = positionCalculator;
        this.tenantContext = tenantContext;
        this.applicationTime = applicationTime;
    }

    /** Compatibility constructor for callers using the prior signature without application time. */
    public PackageCommercialService(
        CoordinationCommercialPort commercialPort,
        EventCollaborationPort eventPort,
        EventCollaborationService collaborationService,
        CommercialPositionCalculator positionCalculator,
        TenantContext tenantContext
    ) {
        this(commercialPort, eventPort, collaborationService, positionCalculator,
            tenantContext, ApplicationTime.systemUtc());
    }

    /** Hands a saved recommendation to the event's financial approver. */
    @Transactional
    public void notifySupplierAwardRequested(Event event, ServiceEngagement engagement) {
        collaborationService.notifyUser(event, event.getLeadPlannerId(), tenantContext.getUserId(),
            "SUPPLIER_AWARD_APPROVAL_REQUESTED", "Supplier award needs approval", engagement.getName(),
            "SERVICE_ENGAGEMENT", engagement.getId());
        collaborationService.trackPackageActivity(event.getOrganizationId(), event.getId(),
            engagement.getDeliveryPackageId(), "SUPPLIER_AWARD_RECOMMENDED", "SERVICE_ENGAGEMENT",
            engagement.getId(), tenantContext.getUserId(), engagement.getName() + " supplier award recommended", null);
    }

    /** Records a durable decision and hands the service back to its sourcing owners. */
    @Transactional
    public void notifySupplierAwardDecision(Event event, ServiceEngagement engagement, String revisionReason) {
        boolean returned = revisionReason != null;
        String title = returned ? "Supplier recommendation needs revision" : "Supplier award approved";
        String body = engagement.getName() + (returned ? ": " + revisionReason : ". Record the agreement before delivery begins.");
        Set<UUID> owners = new HashSet<>();
        if (engagement.getCoordinatorPackageMemberId() != null) owners.add(engagement.getCoordinatorPackageMemberId());
        commercialPort.findActivePackageTeam(engagement.getDeliveryPackageId()).stream()
            .filter(member -> member.getRole() == PackageTeamRole.ACCOUNTABLE)
            .map(member -> member.getId()).forEach(owners::add);
        String type = returned ? "SUPPLIER_RECOMMENDATION_RETURNED" : "SUPPLIER_AWARD_APPROVED";
        collaborationService.notifyPackageTeamMembers(event, engagement.getDeliveryPackageId(), owners,
            tenantContext.getUserId(), type, title, body, "SERVICE_ENGAGEMENT", engagement.getId());
        collaborationService.trackPackageActivity(event.getOrganizationId(), event.getId(),
            engagement.getDeliveryPackageId(), type, "SERVICE_ENGAGEMENT", engagement.getId(),
            tenantContext.getUserId(), engagement.getName() + (returned
                ? " supplier recommendation returned for revision" : " supplier award approved"),
            returned ? JsonNodeFactory.instance.objectNode().put("reason", revisionReason).toString() : null);
    }

    /** Routes a submitted supplier quote to the service and package planners who own its review. */
    @Transactional
    public int notifySupplierQuoteReceived(
        Event event,
        DeliveryPackage deliveryPackage,
        ServiceEngagement engagement,
        String supplierName
    ) {
        Set<UUID> packageMemberIds = new HashSet<>();
        if (engagement.getCoordinatorPackageMemberId() != null) {
            packageMemberIds.add(engagement.getCoordinatorPackageMemberId());
        }
        commercialPort.findActivePackageTeam(deliveryPackage.getId()).stream()
            .filter(member -> member.getRole() == PackageTeamRole.ACCOUNTABLE)
            .map(member -> member.getId())
            .forEach(packageMemberIds::add);

        String body = (supplierName == null || supplierName.isBlank()
            ? "A supplier" : supplierName.trim())
            + " submitted a quote for " + engagement.getName() + ".";
        int notified = collaborationService.notifyPackageTeamMembers(
            event,
            deliveryPackage.getId(),
            packageMemberIds,
            null,
            "SUPPLIER_QUOTE_RECEIVED",
            "Supplier quote received",
            body,
            "SERVICE_ENGAGEMENT",
            engagement.getId()
        );
        if (notified > 0) return notified;

        UUID leadPlannerId = event.getLeadPlannerId() != null
            ? event.getLeadPlannerId()
            : event.getCreatedBy();
        collaborationService.notifyUser(
            event,
            leadPlannerId,
            null,
            "SUPPLIER_QUOTE_RECEIVED",
            "Supplier quote received",
            body,
            "SERVICE_ENGAGEMENT",
            engagement.getId()
        );
        return leadPlannerId == null ? 0 : 1;
    }

    /** Allocates authorised capacity to a package without recording spend. */
    @Transactional
    public PackageAllocation allocate(
        String eventIdOrSlug,
        UUID packageId,
        CreateAllocationCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        requireOpenForPlanning(deliveryPackage);
        CommercialBudget budget = requireBudget(event.getId());
        validateAllocation(deliveryPackage, command);
        if (!commercialPort.findActiveAllocationsByPackageId(packageId).isEmpty()) {
            throw new IllegalStateException(
                "A package has one budget allocation. Revise the existing allocation instead.");
        }
        if (command.fundingTreatment() == PackageBudgetTreatment.CONTROLLED_BUDGET) {
            var current = positionCalculator.calculate(
                budget,
                commercialPort.findActiveAllocationsByBudgetId(budget.getId()),
                commercialPort.findLedgerEntriesByBudgetId(budget.getId())
            );
            if (current.availableToAllocate().compareTo(command.amount()) < 0) {
                throw new IllegalStateException(
                    "Allocation exceeds the authorised budget available after contingency.");
            }
        }

        PackageAllocation allocation = new PackageAllocation();
        allocation.setCommercialBudgetId(budget.getId());
        allocation.setDeliveryPackageId(deliveryPackage.getId());
        allocation.setLabel(command.label().trim());
        allocation.setFundingTreatment(command.fundingTreatment());
        allocation.setAmount(command.amount());
        allocation.setNotes(trimToNull(command.notes()));
        PackageAllocation saved = commercialPort.saveAllocation(allocation);
        deliveryPackage.setBudgetTreatment(command.fundingTreatment());
        commercialPort.savePackage(deliveryPackage);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(),
            event.getId(),
            deliveryPackage.getId(),
            "PACKAGE_BUDGET_ALLOCATED",
            PACKAGE_ENTITY,
            deliveryPackage.getId(),
            tenantContext.getUserId(),
            command.amount() + " " + budget.getCurrency() + " allocated to "
                + deliveryPackage.getName(),
            null
        );
        return saved;
    }

    /**
     * Revises a planner's budget intention while leaving estimates, invoices,
     * and payments linked to the same allocation identity.
     */
    @Transactional
    public PackageAllocation reviseAllocation(
        String eventIdOrSlug,
        UUID packageId,
        UUID allocationId,
        UpdateAllocationCommand command
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        requireOpenForPlanning(deliveryPackage);
        CommercialBudget budget = requireBudget(event.getId());
        PackageAllocation allocation = commercialPort
            .findActiveAllocationsByPackageId(packageId)
            .stream()
            .filter(item -> item.getId().equals(allocationId))
            .findFirst()
            .orElseThrow(() -> new NoSuchElementException(
                "Package budget purpose not found."));
        validateAllocation(deliveryPackage, new CreateAllocationCommand(
            command.label(), command.fundingTreatment(), command.amount(), command.notes()));
        if (command.reason() == null || command.reason().isBlank()) {
            throw new IllegalArgumentException("Explain why the package budget changed.");
        }
        validateRevisedCapacity(budget, allocation, command);

        BigDecimal previousAmount = allocation.getAmount();
        String previousLabel = allocation.getLabel();
        allocation.setLabel(command.label().trim());
        allocation.setFundingTreatment(command.fundingTreatment());
        allocation.setAmount(command.amount());
        allocation.setNotes(trimToNull(command.notes()));
        PackageAllocation saved = commercialPort.saveAllocation(allocation);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(),
            event.getId(),
            deliveryPackage.getId(),
            "PACKAGE_BUDGET_REVISED",
            PACKAGE_ENTITY,
            deliveryPackage.getId(),
            tenantContext.getUserId(),
            previousLabel + " revised from " + previousAmount + " to "
                + saved.getAmount() + " " + budget.getCurrency(),
            command.reason().trim()
        );
        return saved;
    }

    /** Checks only the additional controlled-budget capacity introduced by a revision. */
    private void validateRevisedCapacity(
        CommercialBudget budget,
        PackageAllocation allocation,
        UpdateAllocationCommand command
    ) {
        if (command.fundingTreatment() != PackageBudgetTreatment.CONTROLLED_BUDGET) {
            return;
        }
        BigDecimal released = allocation.getFundingTreatment()
            == PackageBudgetTreatment.CONTROLLED_BUDGET
                ? allocation.getAmount() : BigDecimal.ZERO;
        BigDecimal increase = command.amount().subtract(released);
        if (increase.compareTo(BigDecimal.ZERO) <= 0) {
            return;
        }
        var current = positionCalculator.calculate(
            budget,
            commercialPort.findActiveAllocationsByBudgetId(budget.getId()),
            commercialPort.findLedgerEntriesByBudgetId(budget.getId())
        );
        if (current.availableToAllocate().compareTo(increase) < 0) {
            throw new IllegalStateException(
                "Budget revision exceeds the authorised budget available after contingency.");
        }
    }

    /**
     * Appends a commercial fact. Existing entries remain untouched; corrections
     * provide supersedesEntryId so projections ignore the replaced fact.
     */
    @Transactional
    public CommercialLedgerEntry appendEntry(
        String eventIdOrSlug,
        UUID packageId,
        AppendLedgerEntryCommand command
    ) {
        return appendEntry(eventIdOrSlug, packageId, command, tenantContext.getUserId());
    }

    /** Records a provider-submitted invoice without granting provider planner authority. */
    @Transactional
    public CommercialLedgerEntry appendExternalInvoice(
        String eventIdOrSlug,
        UUID packageId,
        UUID providerId,
        AppendLedgerEntryCommand command
    ) {
        if (command.entryType() != CommercialLedgerEntryType.INVOICE
            || command.status() != CommercialLedgerStatus.PENDING_APPROVAL) {
            throw new IllegalArgumentException("A vendor portal submission must be a pending invoice.");
        }
        return appendEntry(eventIdOrSlug, packageId, command, providerId);
    }

    /** Approves a pending invoice after the planner has matched it to its commitment. */
    @Transactional
    public CommercialLedgerEntry approveInvoice(
        String eventIdOrSlug,
        UUID packageId,
        UUID entryId
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        requireNotClosed(deliveryPackage);
        CommercialBudget budget = requireBudget(event.getId());
        CommercialLedgerEntry invoice = commercialPort.findLedgerEntriesByBudgetId(budget.getId()).stream()
            .filter(entry -> entry.getId().equals(entryId))
            .filter(entry -> packageId.equals(entry.getDeliveryPackageId()))
            .filter(entry -> entry.getEntryType() == CommercialLedgerEntryType.INVOICE)
            .findFirst()
            .orElseThrow(() -> new NoSuchElementException("Invoice not found."));
        if (invoice.getStatus() != CommercialLedgerStatus.PENDING_APPROVAL) {
            throw new IllegalStateException("Only pending invoices can be approved.");
        }
        ServiceEngagement engagement = commercialPort.findEngagementByIdAndPackageId(
                invoice.getServiceEngagementId(), packageId)
            .orElseThrow(() -> new IllegalStateException("Invoice service is no longer available."));
        validateInvoiceCapacityOnApproval(invoice, engagement, budget);
        invoice.setStatus(CommercialLedgerStatus.APPROVED);
        invoice.setApprovedBy(tenantContext.getUserId());
        invoice.setApprovedAt(applicationTime.now());
        CommercialLedgerEntry saved = commercialPort.saveLedgerEntry(invoice);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(), event.getId(), deliveryPackage.getId(),
            "COMMERCIAL_INVOICE_APPROVED", LEDGER_ENTITY, saved.getId(),
            tenantContext.getUserId(), "Invoice " + saved.getReference() + " approved", null);
        return saved;
    }

    /** Rejects a pending invoice while preserving the provider's original submission. */
    @Transactional
    public CommercialLedgerEntry rejectInvoice(
        String eventIdOrSlug,
        UUID packageId,
        UUID entryId,
        String reason
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        requireNotClosed(deliveryPackage);
        CommercialBudget budget = requireBudget(event.getId());
        if (reason == null || reason.isBlank()) {
            throw new IllegalArgumentException("Explain why the invoice needs correction.");
        }
        CommercialLedgerEntry invoice = commercialPort.findLedgerEntriesByBudgetId(budget.getId()).stream()
            .filter(entry -> entry.getId().equals(entryId))
            .filter(entry -> packageId.equals(entry.getDeliveryPackageId()))
            .filter(entry -> entry.getEntryType() == CommercialLedgerEntryType.INVOICE)
            .findFirst()
            .orElseThrow(() -> new NoSuchElementException("Invoice not found."));
        if (invoice.getStatus() != CommercialLedgerStatus.PENDING_APPROVAL) {
            throw new IllegalStateException("Only pending invoices can be rejected.");
        }
        invoice.setStatus(CommercialLedgerStatus.REJECTED);
        invoice.setDescription("Correction requested: " + reason.trim());
        invoice.setApprovedBy(tenantContext.getUserId());
        invoice.setApprovedAt(applicationTime.now());
        CommercialLedgerEntry saved = commercialPort.saveLedgerEntry(invoice);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(), event.getId(), deliveryPackage.getId(),
            "COMMERCIAL_INVOICE_REJECTED", LEDGER_ENTITY, saved.getId(),
            tenantContext.getUserId(), "Invoice " + saved.getReference() + " needs correction", reason.trim());
        return saved;
    }

    /** Performs the shared append-only ledger write for internal and external actors. */
    private CommercialLedgerEntry appendEntry(
        String eventIdOrSlug,
        UUID packageId,
        AppendLedgerEntryCommand command,
        UUID actorId
    ) {
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        CommercialBudget budget = requireBudget(event.getId());
        validateCancelledPackageEntry(deliveryPackage, command.entryType());
        validateEntry(command, budget);
        validateCommitmentCapacity(deliveryPackage, command, budget);
        ServiceEngagement engagement = command.serviceEngagementId() == null
            ? null
            : commercialPort.findEngagementByIdAndPackageId(
                    command.serviceEngagementId(),
                    deliveryPackage.getId())
                .orElseThrow(() -> new IllegalArgumentException(
                    "Service engagement does not belong to this package."));
        if (command.entryType() == CommercialLedgerEntryType.COMMITMENT
            && engagement == null) {
            throw new IllegalStateException(
                "A supplier commitment must reference an authorised service engagement.");
        }
        if (command.entryType() == CommercialLedgerEntryType.INVOICE) {
            validateInvoice(command, engagement, budget);
        }
        if (command.entryType() == CommercialLedgerEntryType.PAYMENT
            || command.entryType() == CommercialLedgerEntryType.CREDIT) {
            validateSettlementEntry(command, deliveryPackage, budget);
        }

        CommercialLedgerEntry entry = new CommercialLedgerEntry();
        entry.setCommercialBudgetId(budget.getId());
        entry.setDeliveryPackageId(deliveryPackage.getId());
        entry.setPackageAllocationId(command.packageAllocationId());
        entry.setServiceEngagementId(command.serviceEngagementId());
        entry.setParentEntryId(command.parentEntryId());
        entry.setSupersedesEntryId(command.supersedesEntryId());
        entry.setEntryType(command.entryType());
        entry.setStatus(
            command.status() == null ? CommercialLedgerStatus.DRAFT : command.status());
        entry.setAmount(command.amount());
        entry.setCurrency(budget.getCurrency());
        entry.setReference(trimToNull(command.reference()));
        entry.setDescription(trimToNull(command.description()));
        entry.setEffectiveDate(command.effectiveDate());
        entry.setCreatedBy(actorId);
        if (entry.getStatus() == CommercialLedgerStatus.APPROVED
            || entry.getStatus() == CommercialLedgerStatus.POSTED) {
            entry.setApprovedBy(actorId);
            entry.setApprovedAt(applicationTime.now());
        }
        CommercialLedgerEntry saved = commercialPort.saveLedgerEntry(entry);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(),
            event.getId(),
            deliveryPackage.getId(),
            "COMMERCIAL_LEDGER_ENTRY_APPENDED",
            LEDGER_ENTITY,
            saved.getId(),
            actorId,
            saved.getEntryType() + " recorded for " + deliveryPackage.getName(),
            null
        );
        return saved;
    }

    /** Ensures an invoice is tied to one commitment and stays within its balance. */
    private void validateInvoice(
        AppendLedgerEntryCommand command,
        ServiceEngagement engagement,
        CommercialBudget budget
    ) {
        if (engagement == null || command.parentEntryId() == null) {
            throw new IllegalArgumentException(
                "An invoice must reference an awarded service and its commitment.");
        }
        List<CommercialLedgerEntry> entries = commercialPort.findLedgerEntriesByBudgetId(budget.getId());
        CommercialLedgerEntry commitment = entries.stream()
            .filter(entry -> entry.getId().equals(command.parentEntryId()))
            .filter(entry -> entry.getEntryType() == CommercialLedgerEntryType.COMMITMENT)
            .filter(entry -> engagement.getId().equals(entry.getServiceEngagementId()))
            .filter(this::isAuthoritative)
            .findFirst()
            .orElseThrow(() -> new IllegalArgumentException(
                "The invoice must reference an approved commitment for this service."));
        if (command.reference() != null && !command.reference().isBlank()
            && entries.stream()
                .filter(entry -> entry.getEntryType() == CommercialLedgerEntryType.INVOICE)
                .filter(entry -> isAuthoritative(entry)
                    || entry.getStatus() == CommercialLedgerStatus.PENDING_APPROVAL)
                .anyMatch(entry -> command.reference().trim().equalsIgnoreCase(entry.getReference()))) {
            throw new IllegalStateException("An invoice with this reference has already been submitted.");
        }
        var position = positionCalculator.calculatePackage(
            commitment.getDeliveryPackageId(),
            commercialPort.findActiveAllocationsByPackageId(commitment.getDeliveryPackageId()),
            entries,
            commercialPort.findActiveEngagementsByPackageId(commitment.getDeliveryPackageId())
        ).services().stream()
            .filter(item -> engagement.getId().equals(item.serviceEngagementId()))
            .findFirst()
            .orElseThrow(() -> new IllegalStateException("The awarded service commercial position is unavailable."));
        BigDecimal pending = entries.stream()
            .filter(entry -> entry.getEntryType() == CommercialLedgerEntryType.INVOICE)
            .filter(entry -> engagement.getId().equals(entry.getServiceEngagementId()))
            .filter(entry -> entry.getStatus() == CommercialLedgerStatus.PENDING_APPROVAL)
            .map(CommercialLedgerEntry::getAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (position.invoiced().add(pending).add(command.amount()).compareTo(position.committed()) > 0) {
            throw new IllegalStateException(
                "This invoice is higher than the remaining awarded commitment.");
        }
    }

    /** Rechecks the commitment ceiling when a planner approves an invoice. */
    private void validateInvoiceCapacityOnApproval(
        CommercialLedgerEntry invoice,
        ServiceEngagement engagement,
        CommercialBudget budget
    ) {
        List<CommercialLedgerEntry> entries = commercialPort.findLedgerEntriesByBudgetId(budget.getId());
        CommercialLedgerEntry commitment = entries.stream()
            .filter(entry -> entry.getId().equals(invoice.getParentEntryId()))
            .filter(entry -> entry.getEntryType() == CommercialLedgerEntryType.COMMITMENT)
            .filter(entry -> engagement.getId().equals(entry.getServiceEngagementId()))
            .filter(this::isAuthoritative)
            .findFirst()
            .orElseThrow(() -> new IllegalStateException("The invoice commitment is unavailable."));
        BigDecimal otherInvoices = entries.stream()
            .filter(entry -> entry.getEntryType() == CommercialLedgerEntryType.INVOICE)
            .filter(entry -> engagement.getId().equals(entry.getServiceEngagementId()))
            .filter(entry -> !invoice.getId().equals(entry.getId()))
            .filter(entry -> isAuthoritative(entry)
                || entry.getStatus() == CommercialLedgerStatus.PENDING_APPROVAL)
            .map(CommercialLedgerEntry::getAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (otherInvoices.add(invoice.getAmount()).compareTo(commitment.getAmount()) > 0) {
            throw new IllegalStateException("Approving this invoice exceeds the remaining commitment.");
        }
    }

    /** Keeps payments and credits attached to an approved invoice and within its value. */
    private void validateSettlementEntry(
        AppendLedgerEntryCommand command,
        DeliveryPackage deliveryPackage,
        CommercialBudget budget
    ) {
        if (command.parentEntryId() == null) {
            throw new IllegalArgumentException("A payment or credit must reference an invoice.");
        }
        List<CommercialLedgerEntry> entries = commercialPort.findLedgerEntriesByBudgetId(budget.getId());
        CommercialLedgerEntry invoice = entries.stream()
            .filter(entry -> entry.getId().equals(command.parentEntryId()))
            .filter(entry -> entry.getEntryType() == CommercialLedgerEntryType.INVOICE)
            .filter(entry -> entry.getStatus() == CommercialLedgerStatus.APPROVED
                || entry.getStatus() == CommercialLedgerStatus.POSTED)
            .findFirst()
            .orElseThrow(() -> new IllegalArgumentException(
                "Settlement must reference an approved invoice."));
        if (!deliveryPackage.getId().equals(invoice.getDeliveryPackageId())
            || !Objects.equals(command.serviceEngagementId(), invoice.getServiceEngagementId())) {
            throw new IllegalArgumentException(
                "Settlement must use the same package and service as its invoice.");
        }
        BigDecimal settled = entries.stream()
            .filter(entry -> invoice.getId().equals(entry.getParentEntryId()))
            .filter(entry -> entry.getEntryType() == CommercialLedgerEntryType.PAYMENT
                || entry.getEntryType() == CommercialLedgerEntryType.CREDIT)
            .filter(this::isAuthoritative)
            .map(CommercialLedgerEntry::getAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        if (settled.add(command.amount()).compareTo(invoice.getAmount()) > 0) {
            throw new IllegalStateException(
                "This payment or credit is higher than the invoice balance.");
        }
    }

    /**
     * Releases planning authority when a package is cancelled while preserving
     * commitments and actuals that finance still needs to settle and audit.
     */
    @Transactional
    public CommercialCancellationResult releaseForCancellation(
        Event event,
        DeliveryPackage deliveryPackage,
        String reason
    ) {
        CommercialBudget budget = commercialPort
            .findBudgetByEventId(event.getId())
            .orElse(null);
        if (budget == null) {
            return new CommercialCancellationResult(BigDecimal.ZERO, 0);
        }
        List<PackageAllocation> allocations =
            commercialPort.findActiveAllocationsByPackageId(deliveryPackage.getId());
        BigDecimal releasedAmount = allocations.stream()
            .filter(allocation ->
                allocation.getFundingTreatment() == PackageBudgetTreatment.CONTROLLED_BUDGET)
            .map(PackageAllocation::getAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        allocations.forEach(allocation -> {
            allocation.setActive(false);
            commercialPort.saveAllocation(allocation);
        });

        List<CommercialLedgerEntry> allEntries =
            commercialPort.findLedgerEntriesByBudgetId(budget.getId());
        Set<UUID> alreadySuperseded = allEntries.stream()
            .filter(this::isAuthoritative)
            .map(CommercialLedgerEntry::getSupersedesEntryId)
            .filter(java.util.Objects::nonNull)
            .collect(Collectors.toCollection(HashSet::new));
        List<CommercialLedgerEntry> planningEntries = allEntries.stream()
            .filter(entry ->
                deliveryPackage.getId().equals(entry.getDeliveryPackageId()))
            .filter(entry -> !alreadySuperseded.contains(entry.getId()))
            .filter(this::isApprovedPlanningEntry)
            .toList();
        planningEntries.forEach(entry ->
            commercialPort.saveLedgerEntry(cancellationReversal(
                event,
                entry,
                reason,
                budget.getCurrency()
            ))
        );

        if (!allocations.isEmpty() || !planningEntries.isEmpty()) {
            collaborationService.trackPackageActivity(
                event.getOrganizationId(),
                event.getId(),
                deliveryPackage.getId(),
                "PACKAGE_COMMERCIAL_RELEASED",
                PACKAGE_ENTITY,
                deliveryPackage.getId(),
                tenantContext.getUserId(),
                releasedAmount + " " + budget.getCurrency() + " released and "
                    + planningEntries.size() + " planning record(s) closed for "
                    + deliveryPackage.getName(),
                reason
            );
        }
        return new CommercialCancellationResult(
            releasedAmount,
            planningEntries.size()
        );
    }

    /** Builds the append-only reversal that neutralizes one estimate or quote. */
    private CommercialLedgerEntry cancellationReversal(
        Event event,
        CommercialLedgerEntry original,
        String reason,
        String currency
    ) {
        CommercialLedgerEntry reversal = new CommercialLedgerEntry();
        reversal.setCommercialBudgetId(original.getCommercialBudgetId());
        reversal.setDeliveryPackageId(original.getDeliveryPackageId());
        reversal.setPackageAllocationId(original.getPackageAllocationId());
        reversal.setServiceEngagementId(original.getServiceEngagementId());
        reversal.setParentEntryId(original.getId());
        reversal.setSupersedesEntryId(original.getId());
        reversal.setEntryType(original.getEntryType());
        reversal.setStatus(CommercialLedgerStatus.REVERSED);
        reversal.setAmount(original.getAmount());
        reversal.setCurrency(currency);
        reversal.setReference(original.getReference());
        reversal.setDescription("Closed when package was cancelled: " + reason.trim());
        reversal.setEffectiveDate(applicationTime.todayForEvent(event));
        reversal.setCreatedBy(tenantContext.getUserId());
        reversal.setApprovedBy(tenantContext.getUserId());
        reversal.setApprovedAt(applicationTime.now());
        return reversal;
    }

    /** Limits automatic cancellation reversals to uncommitted planning facts. */
    private boolean isApprovedPlanningEntry(CommercialLedgerEntry entry) {
        return isAuthoritative(entry)
            && (entry.getStatus() == CommercialLedgerStatus.APPROVED
                || entry.getStatus() == CommercialLedgerStatus.POSTED)
            && (entry.getEntryType() == CommercialLedgerEntryType.PACKAGE_ESTIMATE
                || entry.getEntryType() == CommercialLedgerEntryType.SUPPLIER_QUOTE);
    }

    /** Recognizes records that can supersede an earlier append-only fact. */
    private boolean isAuthoritative(CommercialLedgerEntry entry) {
        return entry.getStatus() == CommercialLedgerStatus.APPROVED
            || entry.getStatus() == CommercialLedgerStatus.POSTED
            || entry.getStatus() == CommercialLedgerStatus.REVERSED;
    }

    /**
     * Freezes invoice approval/rejection on a closed package. Closing follows
     * acceptance and locks the package as read-only history, so an invoice left
     * pending at close is a record to read, not one to still act on here.
     */
    private void requireNotClosed(DeliveryPackage deliveryPackage) {
        if (deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CLOSED) {
            throw new IllegalStateException(
                "A closed package is read-only and its invoices cannot be changed.");
        }
    }

    /**
     * Prevents cancelled or closed work from reserving or revising planning
     * capacity. A CLOSED package is finished, read-only history — the sibling
     * delivery and command services freeze it through {@code requireMutablePackage},
     * and the commercial ledger must apply the same rule so no funding change can
     * be written to a package the workspace presents as closed.
     */
    private void requireOpenForPlanning(DeliveryPackage deliveryPackage) {
        if (deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.READY) {
            throw new IllegalStateException(
                "The approved plan is locked. Reopen the package before changing its budget.");
        }
        if (deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CANCELLED) {
            throw new IllegalStateException(
                "Restore the package before changing its planned budget.");
        }
        if (deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CLOSED) {
            throw new IllegalStateException(
                "A closed package is read-only and its budget cannot be changed.");
        }
    }

    /**
     * Allows post-cancellation settlement records but rejects new estimates,
     * quotes, commitments, and budget changes for work that is no longer live.
     * A CLOSED package is fully frozen: unlike cancellation, closing follows
     * acceptance and finishes the coordination-stage commercial work, so no
     * further ledger entry — including settlement — is written here. Any cash
     * movement after close belongs to Closeout, not Coordination.
     */
    private void validateCancelledPackageEntry(
        DeliveryPackage deliveryPackage,
        CommercialLedgerEntryType entryType
    ) {
        if (deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CLOSED) {
            throw new IllegalStateException(
                "A closed package is read-only and cannot receive new commercial records.");
        }
        if (deliveryPackage.getLifecycleStatus() != DeliveryPackageStatus.CANCELLED) {
            return;
        }
        if (entryType != CommercialLedgerEntryType.INVOICE
            && entryType != CommercialLedgerEntryType.PAYMENT
            && entryType != CommercialLedgerEntryType.CREDIT) {
            throw new IllegalStateException(
                "Cancelled packages only accept invoices, payments, or credits "
                    + "needed to settle existing obligations.");
        }
    }

    /** Enforces allocation semantics before writing commercial authority. */
    private void validateAllocation(
        DeliveryPackage deliveryPackage,
        CreateAllocationCommand command
    ) {
        if (command.label() == null || command.label().isBlank()) {
            throw new IllegalArgumentException("Allocation label is required.");
        }
        if (command.fundingTreatment() == null
            || command.fundingTreatment() == PackageBudgetTreatment.TO_BE_ESTIMATED) {
            throw new IllegalArgumentException("A resolved funding treatment is required.");
        }
        if (command.amount() == null || command.amount().compareTo(BigDecimal.ZERO) < 0) {
            throw new IllegalArgumentException("Allocation amount cannot be negative.");
        }
        boolean canonicalPackageFunding = "Package funding".equalsIgnoreCase(
            command.label().trim());
        if (!canonicalPackageFunding && !sharesScopeLanguage(deliveryPackage, command.label())
            && (command.notes() == null || command.notes().isBlank())) {
            throw new IllegalArgumentException(
                "Explain how this budget purpose supports the package scope, "
                    + "or place it in a more suitable package.");
        }
    }

    /** Flags budget purposes with no meaningful language in the package boundary. */
    private boolean sharesScopeLanguage(DeliveryPackage deliveryPackage, String label) {
        String boundary = (
            deliveryPackage.getName() + " "
                + deliveryPackage.getOutcome() + " "
                + deliveryPackage.getScope()
        ).toLowerCase();
        return java.util.Arrays.stream(label.toLowerCase().split("[^a-z0-9]+"))
            .filter(word -> word.length() > 3)
            .anyMatch(boundary::contains);
    }

    /** Enforces currency and immutable-ledger requirements. */
    private void validateEntry(
        AppendLedgerEntryCommand command,
        CommercialBudget budget
    ) {
        if (command.entryType() == null) {
            throw new IllegalArgumentException("Ledger entry type is required.");
        }
        if (command.entryType() == CommercialLedgerEntryType.PACKAGE_ESTIMATE) {
            throw new IllegalArgumentException(
                "Package estimates come from provider service estimates; record the service estimate instead.");
        }
        if (command.amount() == null || command.amount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Ledger amount must be greater than zero.");
        }
        if (command.currency() != null
            && !budget.getCurrency().equalsIgnoreCase(command.currency().trim())) {
            throw new IllegalArgumentException(
                "Ledger currency must match the event commercial budget.");
        }
    }

    /** Prevents an awarded supplier commitment from exceeding package funding. */
    private void validateCommitmentCapacity(
        DeliveryPackage deliveryPackage,
        AppendLedgerEntryCommand command,
        CommercialBudget budget
    ) {
        if (command.entryType() != CommercialLedgerEntryType.COMMITMENT) {
            return;
        }
        List<PackageAllocation> allocations = commercialPort
            .findActiveAllocationsByPackageId(deliveryPackage.getId());
        if (allocations.stream().noneMatch(item ->
            item.getFundingTreatment() == PackageBudgetTreatment.CONTROLLED_BUDGET)) {
            return;
        }
        CommercialPositionCalculator.PackageCommercialPosition current =
            positionCalculator.calculatePackage(
                deliveryPackage.getId(),
                allocations,
                commercialPort.findLedgerEntriesByBudgetId(budget.getId()),
                commercialPort.findActiveEngagementsByPackageId(deliveryPackage.getId())
            );
        if (current.committed().add(command.amount()).compareTo(current.funding()) > 0) {
            throw new IllegalStateException(
                "This supplier award exceeds the package budget. Revise the package funding or choose another proposal.");
        }
    }

    /** Resolves the replacement budget created from the confirmed guardrail. */
    private CommercialBudget requireBudget(UUID eventId) {
        return commercialPort.findBudgetByEventId(eventId)
            .orElseThrow(() -> new IllegalStateException(
                "Create a delivery package to initialize the Coordination budget."));
    }

    /** Resolves a package inside its event boundary. */
    private DeliveryPackage requirePackage(Event event, UUID packageId) {
        return commercialPort.findPackageByIdAndEventId(packageId, event.getId())
            .orElseThrow(() -> new NoSuchElementException("Delivery package not found."));
    }

    /** Resolves an event inside the signed-in organization. */
    private Event requireEvent(String eventIdOrSlug) {
        return eventPort.findEventByIdOrSlug(eventIdOrSlug, tenantContext.getOrganizationId())
            .filter(event -> event.getOrganizationId().equals(tenantContext.getOrganizationId()))
            .orElseThrow(() -> new NoSuchElementException("Event not found."));
    }

    /** Converts blank optional text to null at the application boundary. */
    private String trimToNull(String value) {
        return value == null || value.isBlank() ? null : value.trim();
    }

    /** Input for reserving one funding source against a package. */
    public record CreateAllocationCommand(
        String label,
        PackageBudgetTreatment fundingTreatment,
        BigDecimal amount,
        String notes
    ) {}

    /** Input for a reasoned revision of one package budget purpose. */
    public record UpdateAllocationCommand(
        String label,
        PackageBudgetTreatment fundingTreatment,
        BigDecimal amount,
        String notes,
        String reason
    ) {}

    /** Input for appending a traceable estimate, quote, commitment, or actual. */
    public record AppendLedgerEntryCommand(
        UUID packageAllocationId,
        UUID serviceEngagementId,
        UUID parentEntryId,
        UUID supersedesEntryId,
        CommercialLedgerEntryType entryType,
        CommercialLedgerStatus status,
        BigDecimal amount,
        String currency,
        String reference,
        String description,
        java.time.LocalDate effectiveDate
    ) {}

    /** Summarizes the financial planning records closed during cancellation. */
    public record CommercialCancellationResult(
        BigDecimal releasedAmount,
        int reversedPlanningEntries
    ) {}
}
