package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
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
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.NoSuchElementException;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Owns package allocations and append-only commercial facts. Every total is
 * validated through the canonical CommercialPositionCalculator.
 */
@Service
@RequiredArgsConstructor
public class PackageCommercialService {

    private static final String PACKAGE_ENTITY = "DELIVERY_PACKAGE";
    private static final String LEDGER_ENTITY = "COMMERCIAL_LEDGER_ENTRY";

    private final CoordinationCommercialPort commercialPort;
    private final EventCollaborationPort eventPort;
    private final EventCollaborationService collaborationService;
    private final CommercialPositionCalculator positionCalculator;
    private final TenantContext tenantContext;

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
        Event event = requireEvent(eventIdOrSlug);
        DeliveryPackage deliveryPackage = requirePackage(event, packageId);
        CommercialBudget budget = requireBudget(event.getId());
        validateCancelledPackageEntry(deliveryPackage, command.entryType());
        validateEntry(command, budget);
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
        entry.setCreatedBy(tenantContext.getUserId());
        if (entry.getStatus() == CommercialLedgerStatus.APPROVED
            || entry.getStatus() == CommercialLedgerStatus.POSTED) {
            entry.setApprovedBy(tenantContext.getUserId());
            entry.setApprovedAt(Instant.now());
        }
        CommercialLedgerEntry saved = commercialPort.saveLedgerEntry(entry);
        collaborationService.trackPackageActivity(
            event.getOrganizationId(),
            event.getId(),
            deliveryPackage.getId(),
            "COMMERCIAL_LEDGER_ENTRY_APPENDED",
            LEDGER_ENTITY,
            saved.getId(),
            tenantContext.getUserId(),
            saved.getEntryType() + " recorded for " + deliveryPackage.getName(),
            null
        );
        return saved;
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
        reversal.setEffectiveDate(LocalDate.now());
        reversal.setCreatedBy(tenantContext.getUserId());
        reversal.setApprovedBy(tenantContext.getUserId());
        reversal.setApprovedAt(Instant.now());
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

    /** Prevents cancelled work from reserving or revising planning capacity. */
    private void requireOpenForPlanning(DeliveryPackage deliveryPackage) {
        if (deliveryPackage.getLifecycleStatus() == DeliveryPackageStatus.CANCELLED) {
            throw new IllegalStateException(
                "Restore the package before changing its planned budget.");
        }
    }

    /**
     * Allows post-cancellation settlement records but rejects new estimates,
     * quotes, commitments, and budget changes for work that is no longer live.
     */
    private void validateCancelledPackageEntry(
        DeliveryPackage deliveryPackage,
        CommercialLedgerEntryType entryType
    ) {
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
        if (!sharesScopeLanguage(deliveryPackage, command.label())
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
        if (command.amount() == null || command.amount().compareTo(BigDecimal.ZERO) <= 0) {
            throw new IllegalArgumentException("Ledger amount must be greater than zero.");
        }
        if (command.currency() != null
            && !budget.getCurrency().equalsIgnoreCase(command.currency().trim())) {
            throw new IllegalArgumentException(
                "Ledger currency must match the event commercial budget.");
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
