package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBudget;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialLedgerEntry;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageAllocation;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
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
        return calculate(budget, allocations, entries, List.of());
    }

    /**
     * Produces the event roll-up from package funding and package-owned cost
     * evidence. Service estimates are the earliest forecast; a quote,
     * commitment, or invoice replaces that estimate for the same service
     * rather than being added on top of it.
     */
    public CommercialPosition calculate(
        CommercialBudget budget,
        List<PackageAllocation> allocations,
        List<CommercialLedgerEntry> entries,
        List<ServiceEngagement> engagements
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
        BigDecimal estimated = safe(engagements).stream()
            .map(ServiceEngagement::getEstimatedAmount)
            .map(this::safe)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal quoted = sum(effectiveEntries, CommercialLedgerEntryType.SUPPLIER_QUOTE);
        BigDecimal committed = sum(effectiveEntries, CommercialLedgerEntryType.COMMITMENT);
        BigDecimal invoiced = sum(effectiveEntries, CommercialLedgerEntryType.INVOICE);
        BigDecimal paid = sum(effectiveEntries, CommercialLedgerEntryType.PAYMENT);
        BigDecimal credits = sum(effectiveEntries, CommercialLedgerEntryType.CREDIT);
        BigDecimal forecast = forecastByPackage(
            safe(allocations), effectiveEntries, safe(engagements));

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
            forecast.subtract(allocated)
        );
    }

    /**
     * Explains one package's money position and every provider service that
     * contributes to it. This is the canonical source for both the package
     * workspace and event-level roll-up.
     */
    public PackageCommercialPosition calculatePackage(
        UUID packageId,
        List<PackageAllocation> allocations,
        List<CommercialLedgerEntry> entries,
        List<ServiceEngagement> engagements
    ) {
        List<CommercialLedgerEntry> effectiveEntries = effective(safe(entries)).stream()
            .filter(entry -> packageId.equals(entry.getDeliveryPackageId()))
            .toList();
        List<ServiceCostPosition> services = safe(engagements).stream()
            .filter(service -> packageId.equals(service.getDeliveryPackageId()))
            .map(service -> servicePosition(service, effectiveEntries))
            .toList();
        BigDecimal funding = safe(allocations).stream()
            .filter(PackageAllocation::isActive)
            .filter(allocation -> packageId.equals(allocation.getDeliveryPackageId()))
            .map(PackageAllocation::getAmount)
            .map(this::safe)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal forecast = total(services, ServiceCostPosition::forecast)
            .add(unlinkedForecast(effectiveEntries));
        BigDecimal committed = sum(effectiveEntries, CommercialLedgerEntryType.COMMITMENT);
        BigDecimal invoiced = sum(effectiveEntries, CommercialLedgerEntryType.INVOICE);
        BigDecimal paid = sum(effectiveEntries, CommercialLedgerEntryType.PAYMENT);
        return new PackageCommercialPosition(
            funding,
            total(services, ServiceCostPosition::estimated),
            total(services, ServiceCostPosition::quoted),
            forecast,
            committed,
            invoiced,
            paid,
            invoiced.subtract(paid).max(BigDecimal.ZERO),
            funding.subtract(forecast),
            services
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
    private BigDecimal forecastByPackage(
        List<PackageAllocation> allocations,
        List<CommercialLedgerEntry> entries,
        List<ServiceEngagement> engagements
    ) {
        Set<UUID> packageIds = new HashSet<>();
        allocations.stream().map(PackageAllocation::getDeliveryPackageId)
            .forEach(packageIds::add);
        entries.stream().map(CommercialLedgerEntry::getDeliveryPackageId)
            .forEach(packageIds::add);
        engagements.stream().map(ServiceEngagement::getDeliveryPackageId)
            .forEach(packageIds::add);
        return packageIds.stream()
            .map(packageId -> calculatePackage(
                packageId, allocations, entries, engagements).forecast())
            .reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /** Builds one service forecast without double-counting lifecycle stages. */
    private ServiceCostPosition servicePosition(
        ServiceEngagement service,
        List<CommercialLedgerEntry> entries
    ) {
        List<CommercialLedgerEntry> serviceEntries = entries.stream()
            .filter(entry -> service.getId().equals(entry.getServiceEngagementId()))
            .toList();
        BigDecimal estimated = safe(service.getEstimatedAmount());
        BigDecimal quoted = sum(serviceEntries, CommercialLedgerEntryType.SUPPLIER_QUOTE);
        BigDecimal committed = sum(serviceEntries, CommercialLedgerEntryType.COMMITMENT);
        BigDecimal invoiced = sum(serviceEntries, CommercialLedgerEntryType.INVOICE);
        BigDecimal paid = sum(serviceEntries, CommercialLedgerEntryType.PAYMENT);
        BigDecimal forecast;
        String basis;
        if (invoiced.signum() > 0 || committed.signum() > 0) {
            forecast = committed.max(invoiced);
            basis = invoiced.compareTo(committed) > 0 ? "INVOICE" : "COMMITMENT";
        } else if (quoted.signum() > 0) {
            forecast = quoted;
            basis = "SUPPLIER_QUOTE";
        } else {
            forecast = estimated;
            basis = "PLANNER_ESTIMATE";
        }
        return new ServiceCostPosition(
            service.getId(), service.getName(), estimated, quoted, forecast,
            committed, invoiced, paid,
            invoiced.subtract(paid).max(BigDecimal.ZERO), basis);
    }

    /** Includes explicit package costs that are not attached to a provider service. */
    private BigDecimal unlinkedForecast(List<CommercialLedgerEntry> entries) {
        List<CommercialLedgerEntry> unlinked = entries.stream()
            .filter(entry -> entry.getServiceEngagementId() == null)
            .toList();
        BigDecimal quoted = sum(unlinked, CommercialLedgerEntryType.SUPPLIER_QUOTE);
        BigDecimal committed = sum(unlinked, CommercialLedgerEntryType.COMMITMENT);
        BigDecimal invoiced = sum(unlinked, CommercialLedgerEntryType.INVOICE);
        return invoiced.signum() > 0 || committed.signum() > 0
            ? committed.max(invoiced)
            : quoted;
    }

    /** Sums one numeric projection from a package's provider-service rows. */
    private BigDecimal total(
        List<ServiceCostPosition> services,
        java.util.function.Function<ServiceCostPosition, BigDecimal> value
    ) {
        return services.stream().map(value).reduce(BigDecimal.ZERO, BigDecimal::add);
    }

    /** Normalizes nullable lists at the calculator boundary. */
    private <T> List<T> safe(List<T> items) {
        return items == null ? List.of() : items;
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

    /** Package-level roll-up shown wherever planners coordinate its outcome. */
    public record PackageCommercialPosition(
        BigDecimal funding,
        BigDecimal estimated,
        BigDecimal quoted,
        BigDecimal forecast,
        BigDecimal committed,
        BigDecimal invoiced,
        BigDecimal paid,
        BigDecimal outstanding,
        BigDecimal remainingForecast,
        List<ServiceCostPosition> services
    ) {}

    /** One provider service's cost progression without double-counting stages. */
    public record ServiceCostPosition(
        UUID serviceEngagementId,
        String serviceName,
        BigDecimal estimated,
        BigDecimal quoted,
        BigDecimal forecast,
        BigDecimal committed,
        BigDecimal invoiced,
        BigDecimal paid,
        BigDecimal outstanding,
        String forecastBasis
    ) {}
}
