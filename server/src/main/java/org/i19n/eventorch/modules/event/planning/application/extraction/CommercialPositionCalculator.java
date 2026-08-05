package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBudget;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialLedgerEntry;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageAllocation;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerEntryType;
import org.i19n.eventorch.modules.event.planning.domain.enums.CommercialLedgerStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageBudgetTreatment;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Canonically projects the commercial position from package allocations and
 * append-only ledger facts. It is a stateless subsystem component: callers
 * load the aggregates, and this class performs no repository access.
 */
@Component
public class CommercialPositionCalculator {

    /**
     * Produces the totals shown in Budget, package workspaces, Control, and
     * Closeout so those views cannot invent competing financial formulas.
     */
    public CommercialPosition calculate(
        CommercialBudget budget,
        List<PackageAllocation> allocations,
        List<CommercialLedgerEntry> entries
    ) {
        BigDecimal authorised = safe(budget.getAuthorisedAmount());
        BigDecimal contingency = safe(budget.getContingencyAmount());
        BigDecimal allocated = allocations.stream()
            .filter(PackageAllocation::isActive)
            .filter(allocation ->
                allocation.getFundingTreatment() == PackageBudgetTreatment.CONTROLLED_BUDGET)
            .map(PackageAllocation::getAmount)
            .map(this::safe)
            .reduce(BigDecimal.ZERO, BigDecimal::add);

        List<CommercialLedgerEntry> effectiveEntries = effective(entries);
        BigDecimal estimated = sum(effectiveEntries, CommercialLedgerEntryType.PACKAGE_ESTIMATE);
        BigDecimal quoted = sum(effectiveEntries, CommercialLedgerEntryType.SUPPLIER_QUOTE);
        BigDecimal committed = sum(effectiveEntries, CommercialLedgerEntryType.COMMITMENT);
        BigDecimal invoiced = sum(effectiveEntries, CommercialLedgerEntryType.INVOICE);
        BigDecimal paid = sum(effectiveEntries, CommercialLedgerEntryType.PAYMENT);
        BigDecimal credits = sum(effectiveEntries, CommercialLedgerEntryType.CREDIT);
        BigDecimal forecast = forecastByPackage(effectiveEntries);

        return new CommercialPosition(
            authorised,
            contingency,
            allocated,
            authorised.subtract(contingency).subtract(allocated),
            estimated,
            quoted,
            committed,
            invoiced,
            paid,
            credits,
            invoiced.subtract(credits).subtract(paid),
            forecast,
            allocated.subtract(forecast)
        );
    }

    /**
     * Ignores drafts, reversed entries, and facts superseded by a later entry,
     * preserving history without double-counting it.
     */
    private List<CommercialLedgerEntry> effective(List<CommercialLedgerEntry> entries) {
        Set<UUID> superseded = entries.stream()
            .filter(this::isAuthoritative)
            .map(CommercialLedgerEntry::getSupersedesEntryId)
            .filter(java.util.Objects::nonNull)
            .collect(Collectors.toCollection(HashSet::new));
        return entries.stream()
            .filter(entry -> !superseded.contains(entry.getId()))
            .filter(this::contributesToPosition)
            .toList();
    }

    /** Treats an approved reversal as authoritative without counting its amount. */
    private boolean isAuthoritative(CommercialLedgerEntry entry) {
        return contributesToPosition(entry)
            || entry.getStatus() == CommercialLedgerStatus.REVERSED;
    }

    /** Identifies facts whose amounts contribute to the live commercial position. */
    private boolean contributesToPosition(CommercialLedgerEntry entry) {
        return entry.getStatus() == CommercialLedgerStatus.APPROVED
            || entry.getStatus() == CommercialLedgerStatus.POSTED;
    }

    /** Sums one ledger fact type from the already-authoritative effective set. */
    private BigDecimal sum(
        List<CommercialLedgerEntry> entries,
        CommercialLedgerEntryType type
    ) {
        return entries.stream()
            .filter(entry -> entry.getEntryType() == type)
            .map(CommercialLedgerEntry::getAmount)
            .map(this::safe)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /**
     * Forecasts each package at the greater of its current estimate or
     * commitments, then sums packages. This avoids one heavily committed
     * package hiding another package's uncommitted expected cost.
     */
    private BigDecimal forecastByPackage(List<CommercialLedgerEntry> entries) {
        Map<UUID, List<CommercialLedgerEntry>> byPackage = entries.stream()
            .collect(Collectors.groupingBy(CommercialLedgerEntry::getDeliveryPackageId));
        return byPackage.values().stream()
            .map(packageEntries -> {
                BigDecimal estimate = sum(
                    packageEntries,
                    CommercialLedgerEntryType.PACKAGE_ESTIMATE
                );
                BigDecimal commitment = sum(
                    packageEntries,
                    CommercialLedgerEntryType.COMMITMENT
                );
                return estimate.max(commitment);
            })
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /** Normalizes nullable persisted amounts at the calculation boundary. */
    private BigDecimal safe(BigDecimal amount) {
        return amount == null ? BigDecimal.ZERO : amount;
    }

    /** Immutable financial projection shared by every lifecycle view. */
    public record CommercialPosition(
        BigDecimal authorised,
        BigDecimal contingency,
        BigDecimal allocated,
        BigDecimal availableToAllocate,
        BigDecimal estimated,
        BigDecimal quoted,
        BigDecimal committed,
        BigDecimal invoiced,
        BigDecimal paid,
        BigDecimal credits,
        BigDecimal outstanding,
        BigDecimal forecast,
        BigDecimal variance
    ) {}
}
