package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBudget;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBaselineVersion;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialGuardrail;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialLedgerEntry;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CoordinationPlan;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageAllocation;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageAssignment;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDependency;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Defines the persistence boundary for ADR-020's replacement Coordination
 * model so application use cases never depend on JPA repositories directly.
 */
public interface CoordinationCommercialPort {

    Optional<CommercialGuardrail> findGuardrailByEventId(UUID eventId);

    CommercialGuardrail saveGuardrail(CommercialGuardrail guardrail);

    Optional<CoordinationPlan> findPlanByEventId(UUID eventId);

    CoordinationPlan savePlan(CoordinationPlan plan);

    Optional<DeliveryPackage> findPackageByIdAndEventId(UUID packageId, UUID eventId);

    List<DeliveryPackage> findPackagesByPlanId(UUID coordinationPlanId);

    DeliveryPackage savePackage(DeliveryPackage deliveryPackage);

    boolean hasPackageHistory(UUID packageId);

    void deletePackage(DeliveryPackage deliveryPackage);

    List<PackageDependency> findDependenciesByPlanId(UUID coordinationPlanId);

    Optional<PackageDependency> findDependencyByIdAndEventId(UUID dependencyId, UUID eventId);

    PackageDependency saveDependency(PackageDependency dependency);

    List<PackageAssignment> findActiveAssignments(UUID packageId);

    PackageAssignment saveAssignment(PackageAssignment assignment);

    Optional<CommercialBudget> findBudgetByEventId(UUID eventId);

    CommercialBudget saveBudget(CommercialBudget budget);

    List<PackageAllocation> findActiveAllocationsByBudgetId(UUID budgetId);

    List<PackageAllocation> findActiveAllocationsByPackageId(UUID packageId);

    PackageAllocation saveAllocation(PackageAllocation allocation);

    List<ServiceEngagement> findActiveEngagementsByPackageId(UUID packageId);

    Optional<ServiceEngagement> findEngagementByIdAndPackageId(UUID engagementId, UUID packageId);

    ServiceEngagement saveEngagement(ServiceEngagement engagement);

    List<PackageDeliverable> findDeliverablesByPackageId(UUID packageId);

    Optional<PackageDeliverable> findDeliverableByIdAndPackageId(UUID deliverableId, UUID packageId);

    PackageDeliverable saveDeliverable(PackageDeliverable deliverable);

    /** Every SUBMITTED, deemed-enabled deliverable across all events, for the
     *  daily deemed-acceptance sweep (which runs outside any tenant scope). */
    List<PackageDeliverable> findSubmittedDeemedCandidates();

    /** Loads a package by id alone; the sweep has no event context up front. */
    Optional<DeliveryPackage> findPackageById(UUID packageId);

    List<CommercialLedgerEntry> findLedgerEntriesByBudgetId(UUID budgetId);

    CommercialLedgerEntry saveLedgerEntry(CommercialLedgerEntry entry);

    CommercialBaselineVersion saveBaselineVersion(CommercialBaselineVersion baselineVersion);
}
