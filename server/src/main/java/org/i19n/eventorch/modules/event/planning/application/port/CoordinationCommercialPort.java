package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBudget;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBaselineVersion;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialGuardrail;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialLedgerEntry;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CoordinationPlan;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageAllocation;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDependency;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDecision;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceDependency;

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

    /** Locks the plan row while validating and changing its dependency graph. */
    Optional<CoordinationPlan> lockPlanByEventId(UUID eventId);

    CoordinationPlan savePlan(CoordinationPlan plan);

    Optional<DeliveryPackage> findPackageByIdAndEventId(UUID packageId, UUID eventId);

    /** Serializes template repair for one package so concurrent retries cannot seed the same item. */
    Optional<DeliveryPackage> lockPackageForTemplateRepair(UUID packageId, UUID eventId);

    List<DeliveryPackage> findPackagesByPlanId(UUID coordinationPlanId);

    DeliveryPackage savePackage(DeliveryPackage deliveryPackage);

    boolean hasPackageHistory(UUID packageId);

    void deletePackage(DeliveryPackage deliveryPackage);

    List<PackageDependency> findDependenciesByPlanId(UUID coordinationPlanId);

    Optional<PackageDependency> findDependencyByIdAndEventId(UUID dependencyId, UUID eventId);

    PackageDependency saveDependency(PackageDependency dependency);

    List<PackageDecision> findDecisionsByPackageId(UUID packageId);

    Optional<PackageDecision> findDecisionByIdAndPackageId(UUID decisionId, UUID packageId);

    PackageDecision saveDecision(PackageDecision decision);

    List<PackageTeamMember> findActivePackageTeam(UUID packageId);

    Optional<PackageTeamMember> findActivePackageTeamMember(
        UUID packageId,
        UUID packageMemberId
    );

    PackageTeamMember savePackageTeamMember(PackageTeamMember member);

    /**
     * Forces any pending package-team-membership writes to reach the database
     * now, in the order they were issued. Changing a member's role ends their
     * current membership (active = false) and inserts a replacement row; both
     * touch the same person and package, and a partial unique index only allows
     * one active row per person per package. Without an explicit flush between
     * the two, the persistence provider is free to run the INSERT before the
     * deactivating UPDATE, momentarily leaving two active rows and tripping that
     * index. Flushing after the deactivation keeps the two statements ordered.
     */
    void flushTeamMembership();

    Optional<CommercialBudget> findBudgetByEventId(UUID eventId);

    CommercialBudget saveBudget(CommercialBudget budget);

    List<PackageAllocation> findActiveAllocationsByBudgetId(UUID budgetId);

    List<PackageAllocation> findActiveAllocationsByPackageId(UUID packageId);

    PackageAllocation saveAllocation(PackageAllocation allocation);

    List<ServiceEngagement> findActiveEngagementsByPackageId(UUID packageId);

    Optional<ServiceEngagement> findEngagementByIdAndPackageId(UUID engagementId, UUID packageId);

    Optional<ServiceEngagement> lockEngagementByIdAndPackageId(UUID engagementId, UUID packageId);

    ServiceEngagement saveEngagement(ServiceEngagement engagement);

    List<ServiceDependency> findServiceDependenciesByPlanId(UUID coordinationPlanId);

    Optional<ServiceDependency> findServiceDependencyByIdAndEventId(
        UUID dependencyId, UUID eventId);

    ServiceDependency saveServiceDependency(ServiceDependency dependency);

    Optional<ServiceEngagement> findEngagementByIdAndEventId(UUID engagementId, UUID eventId);

    List<PackageDeliverable> findDeliverablesByPackageId(UUID packageId);

    Optional<PackageDeliverable> findDeliverableByIdAndPackageId(UUID deliverableId, UUID packageId);

    PackageDeliverable saveDeliverable(PackageDeliverable deliverable);

    void deleteDeliverable(PackageDeliverable deliverable);

    /** Every SUBMITTED, deemed-enabled deliverable across all events, for the
     *  daily deemed-acceptance sweep (which runs outside any tenant scope). */
    List<PackageDeliverable> findSubmittedDeemedCandidates();

    /** Loads a package by id alone; the sweep has no event context up front. */
    Optional<DeliveryPackage> findPackageById(UUID packageId);

    List<CommercialLedgerEntry> findLedgerEntriesByBudgetId(UUID budgetId);

    /** Loads append-only commercial facts for one accountable package. */
    List<CommercialLedgerEntry> findLedgerEntriesByPackageId(UUID packageId);

    CommercialLedgerEntry saveLedgerEntry(CommercialLedgerEntry entry);

    CommercialBaselineVersion saveBaselineVersion(CommercialBaselineVersion baselineVersion);

    Optional<CommercialBaselineVersion> findLatestBaselineVersionByPlanId(UUID coordinationPlanId);
}
