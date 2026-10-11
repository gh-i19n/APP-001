package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import jakarta.persistence.EntityManager;
import jakarta.persistence.LockModeType;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.CoordinationCommercialPort;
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
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Conversation;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDeliverableStatus;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

/**
 * Adapts ADR-020's aggregate-oriented persistence port to JPA. Keeping these
 * queries in one adapter prevents the new application services from importing
 * infrastructure repositories while the bounded context is established.
 */
@Component
@RequiredArgsConstructor
public class CoordinationCommercialAdapter implements CoordinationCommercialPort {

    private final EntityManager entityManager;

    /** Finds the event's Concept-stage commercial boundary, if one exists. */
    @Override
    public Optional<CommercialGuardrail> findGuardrailByEventId(UUID eventId) {
        return singleResult(
            "select g from CommercialGuardrail g where g.eventId = :eventId",
            CommercialGuardrail.class,
            eventId
        );
    }

    /** Persists a new or edited commercial guardrail. */
    @Override
    public CommercialGuardrail saveGuardrail(CommercialGuardrail guardrail) {
        return entityManager.merge(guardrail);
    }

    /** Finds the single Coordination plan attached to an event. */
    @Override
    public Optional<CoordinationPlan> findPlanByEventId(UUID eventId) {
        return singleResult(
            "select p from CoordinationPlan p where p.eventId = :eventId",
            CoordinationPlan.class,
            eventId
        );
    }

    /** Serializes graph mutations that validate against the plan's current edges. */
    @Override
    public Optional<CoordinationPlan> lockPlanByEventId(UUID eventId) {
        return entityManager.createQuery(
                "select p from CoordinationPlan p where p.eventId = :eventId",
                CoordinationPlan.class)
            .setParameter("eventId", eventId)
            .setLockMode(LockModeType.PESSIMISTIC_WRITE)
            .getResultStream()
            .findFirst();
    }

    /** Persists the package portfolio's plan-level state. */
    @Override
    public CoordinationPlan savePlan(CoordinationPlan plan) {
        return entityManager.merge(plan);
    }

    /** Loads a package only when it belongs to the requested event. */
    @Override
    public Optional<DeliveryPackage> findPackageByIdAndEventId(UUID packageId, UUID eventId) {
        return entityManager.createQuery("""
                select p from DeliveryPackage p
                where p.id = :packageId and p.eventId = :eventId
                """, DeliveryPackage.class)
            .setParameter("packageId", packageId)
            .setParameter("eventId", eventId)
            .getResultStream()
            .findFirst();
    }

    @Override
    public Optional<DeliveryPackage> lockPackageForTemplateRepair(UUID packageId, UUID eventId) {
        return entityManager.createQuery("""
                select p from DeliveryPackage p
                where p.id = :packageId and p.eventId = :eventId
                """, DeliveryPackage.class)
            .setParameter("packageId", packageId)
            .setParameter("eventId", eventId)
            .setLockMode(LockModeType.PESSIMISTIC_WRITE)
            .getResultStream()
            .findFirst();
    }

    /** Returns active and historical packages in stable creation order. */
    @Override
    public List<DeliveryPackage> findPackagesByPlanId(UUID coordinationPlanId) {
        return entityManager.createQuery("""
                select p from DeliveryPackage p
                where p.coordinationPlanId = :planId
                order by p.createdAt asc
                """, DeliveryPackage.class)
            .setParameter("planId", coordinationPlanId)
            .getResultList();
    }

    /** Persists an independently versioned delivery package. */
    @Override
    public DeliveryPackage savePackage(DeliveryPackage deliveryPackage) {
        return entityManager.merge(deliveryPackage);
    }

    /**
     * Detects substantive planning history across every package-owned table.
     * Assignments are excluded because choosing an owner is still part of
     * creating an otherwise empty draft.
     */
    @Override
    public boolean hasPackageHistory(UUID packageId) {
        return countByPackage(PackageAllocation.class, "deliveryPackageId", packageId) > 0
            || countByPackage(ServiceEngagement.class, "deliveryPackageId", packageId) > 0
            || countByPackage(PackageDeliverable.class, "deliveryPackageId", packageId) > 0
            || countByPackage(PackageDecision.class, "deliveryPackageId", packageId) > 0
            || countByPackage(CommercialLedgerEntry.class, "deliveryPackageId", packageId) > 0
            || countByPackage(Conversation.class, "deliveryPackageId", packageId) > 0
            || dependencyCount(packageId) > 0;
    }

    /** Permanently removes a validated empty draft and its owner assignment. */
    @Override
    public void deletePackage(DeliveryPackage deliveryPackage) {
        DeliveryPackage managed = entityManager.contains(deliveryPackage)
            ? deliveryPackage
            : entityManager.merge(deliveryPackage);
        entityManager.remove(managed);
    }

    /** Returns package graph edges in stable creation order for timeline views. */
    @Override
    public List<PackageDependency> findDependenciesByPlanId(UUID coordinationPlanId) {
        return entityManager.createQuery("""
                select d from PackageDependency d
                where d.coordinationPlanId = :planId
                order by d.createdAt asc
                """, PackageDependency.class)
            .setParameter("planId", coordinationPlanId)
            .getResultList();
    }

    /** Resolves one package dependency inside the event boundary. */
    @Override
    public Optional<PackageDependency> findDependencyByIdAndEventId(
        UUID dependencyId,
        UUID eventId
    ) {
        return entityManager.createQuery("""
                select d from PackageDependency d
                where d.id = :dependencyId and d.eventId = :eventId
                """, PackageDependency.class)
            .setParameter("dependencyId", dependencyId)
            .setParameter("eventId", eventId)
            .getResultStream()
            .findFirst();
    }

    /** Persists a package dependency edge without touching package children. */
    @Override
    public PackageDependency saveDependency(PackageDependency dependency) {
        return entityManager.merge(dependency);
    }

    /** Returns package decisions in due-date order so attention is predictable. */
    @Override
    public List<PackageDecision> findDecisionsByPackageId(UUID packageId) {
        return entityManager.createQuery("""
                select decision from PackageDecision decision
                where decision.deliveryPackageId = :packageId
                order by decision.dueDate asc, decision.createdAt asc
                """, PackageDecision.class)
            .setParameter("packageId", packageId)
            .getResultList();
    }

    /** Resolves a decision only inside its owning package boundary. */
    @Override
    public Optional<PackageDecision> findDecisionByIdAndPackageId(
        UUID decisionId,
        UUID packageId
    ) {
        return entityManager.createQuery("""
                select decision from PackageDecision decision
                where decision.id = :decisionId
                  and decision.deliveryPackageId = :packageId
                """, PackageDecision.class)
            .setParameter("decisionId", decisionId)
            .setParameter("packageId", packageId)
            .getResultStream()
            .findFirst();
    }

    /** Persists an independently versioned package decision. */
    @Override
    public PackageDecision saveDecision(PackageDecision decision) {
        return entityManager.merge(decision);
    }

    /** Loads the current accountability team for one package. */
    @Override
    public List<PackageTeamMember> findActivePackageTeam(UUID packageId) {
        return entityManager.createQuery("""
                select member from PackageTeamMember member
                where member.deliveryPackageId = :packageId and member.active = true
                order by member.joinedAt asc
                """, PackageTeamMember.class)
            .setParameter("packageId", packageId)
            .getResultList();
    }

    /** Resolves one active membership inside its package boundary. */
    @Override
    public Optional<PackageTeamMember> findActivePackageTeamMember(
        UUID packageId,
        UUID packageMemberId
    ) {
        return entityManager.createQuery("""
                select member from PackageTeamMember member
                where member.id = :packageMemberId
                  and member.deliveryPackageId = :packageId
                  and member.active = true
                """, PackageTeamMember.class)
            .setParameter("packageMemberId", packageMemberId)
            .setParameter("packageId", packageId)
            .getResultStream()
            .findFirst();
    }

    /** Persists package membership history instead of deleting responsibility. */
    @Override
    public PackageTeamMember savePackageTeamMember(PackageTeamMember member) {
        return entityManager.merge(member);
    }

    /**
     * Pushes queued membership changes to the database in issue order. Used
     * when a role change must deactivate the old membership row before the
     * replacement row is inserted, so the "one active row per person per
     * package" partial unique index never sees two active rows at once.
     */
    @Override
    public void flushTeamMembership() {
        entityManager.flush();
    }

    /** Finds the event's replacement commercial budget. */
    @Override
    public Optional<CommercialBudget> findBudgetByEventId(UUID eventId) {
        return singleResult(
            "select b from CommercialBudget b where b.eventId = :eventId",
            CommercialBudget.class,
            eventId
        );
    }

    /** Persists budget authority and baseline state. */
    @Override
    public CommercialBudget saveBudget(CommercialBudget budget) {
        return entityManager.merge(budget);
    }

    /** Returns allocations contributing to the budget's current totals. */
    @Override
    public List<PackageAllocation> findActiveAllocationsByBudgetId(UUID budgetId) {
        return entityManager.createQuery("""
                select a from PackageAllocation a
                where a.commercialBudgetId = :budgetId and a.active = true
                order by a.createdAt asc
                """, PackageAllocation.class)
            .setParameter("budgetId", budgetId)
            .getResultList();
    }

    /** Returns every current funding source attached to a package. */
    @Override
    public List<PackageAllocation> findActiveAllocationsByPackageId(UUID packageId) {
        return entityManager.createQuery("""
                select a from PackageAllocation a
                where a.deliveryPackageId = :packageId and a.active = true
                order by a.createdAt asc
                """, PackageAllocation.class)
            .setParameter("packageId", packageId)
            .getResultList();
    }

    /** Persists an allocation without copying commitment or payment totals onto it. */
    @Override
    public PackageAllocation saveAllocation(PackageAllocation allocation) {
        return entityManager.merge(allocation);
    }

    /** Loads the live provider relationships beneath one package. */
    @Override
    public List<ServiceEngagement> findActiveEngagementsByPackageId(UUID packageId) {
        return entityManager.createQuery("""
                select e from ServiceEngagement e
                where e.deliveryPackageId = :packageId and e.active = true
                order by e.createdAt asc
                """, ServiceEngagement.class)
            .setParameter("packageId", packageId)
            .getResultList();
    }

    /** Resolves an engagement inside its package boundary. */
    @Override
    public Optional<ServiceEngagement> findEngagementByIdAndPackageId(
        UUID engagementId,
        UUID packageId
    ) {
        return entityManager.createQuery("""
                select e from ServiceEngagement e
                where e.id = :engagementId and e.deliveryPackageId = :packageId
                """, ServiceEngagement.class)
            .setParameter("engagementId", engagementId)
            .setParameter("packageId", packageId)
            .getResultStream()
            .findFirst();
    }

    @Override
    public Optional<ServiceEngagement> lockEngagementByIdAndPackageId(
        UUID engagementId,
        UUID packageId
    ) {
        return entityManager.createQuery("""
                select e from ServiceEngagement e
                where e.id = :engagementId and e.deliveryPackageId = :packageId
                """, ServiceEngagement.class)
            .setParameter("engagementId", engagementId)
            .setParameter("packageId", packageId)
            .setLockMode(LockModeType.PESSIMISTIC_WRITE)
            .getResultStream()
            .findFirst();
    }

    /** Persists sourcing and provider-delivery state. */
    @Override
    public ServiceEngagement saveEngagement(ServiceEngagement engagement) {
        return entityManager.merge(engagement);
    }

    @Override
    public Optional<ServiceEngagement> findEngagementByIdAndEventId(UUID engagementId, UUID eventId) {
        return entityManager.createQuery("""
                select e from ServiceEngagement e
                join DeliveryPackage p on p.id = e.deliveryPackageId
                where e.id = :engagementId and p.eventId = :eventId and e.active = true
                """, ServiceEngagement.class)
            .setParameter("engagementId", engagementId)
            .setParameter("eventId", eventId)
            .getResultStream()
            .findFirst();
    }

    @Override
    public List<ServiceDependency> findServiceDependenciesByPlanId(UUID coordinationPlanId) {
        return entityManager.createQuery("""
                select d from ServiceDependency d
                where d.coordinationPlanId = :planId
                order by d.createdAt asc
                """, ServiceDependency.class)
            .setParameter("planId", coordinationPlanId)
            .getResultList();
    }

    @Override
    public Optional<ServiceDependency> findServiceDependencyByIdAndEventId(
        UUID dependencyId, UUID eventId) {
        return entityManager.createQuery("""
                select d from ServiceDependency d
                where d.id = :dependencyId and d.eventId = :eventId
                """, ServiceDependency.class)
            .setParameter("dependencyId", dependencyId)
            .setParameter("eventId", eventId)
            .getResultStream()
            .findFirst();
    }

    @Override
    public ServiceDependency saveServiceDependency(ServiceDependency dependency) {
        return entityManager.merge(dependency);
    }

    /** Returns outputs that prove whether a package can be accepted. */
    @Override
    public List<PackageDeliverable> findDeliverablesByPackageId(UUID packageId) {
        return entityManager.createQuery("""
                select d from PackageDeliverable d
                where d.deliveryPackageId = :packageId
                order by d.dueDate asc nulls last, d.createdAt asc
                """, PackageDeliverable.class)
            .setParameter("packageId", packageId)
            .getResultList();
    }

    /** Resolves one deliverable inside the package that owns it. */
    @Override
    public Optional<PackageDeliverable> findDeliverableByIdAndPackageId(
        UUID deliverableId,
        UUID packageId
    ) {
        return entityManager.createQuery("""
                select d from PackageDeliverable d
                where d.id = :deliverableId and d.deliveryPackageId = :packageId
                """, PackageDeliverable.class)
            .setParameter("deliverableId", deliverableId)
            .setParameter("packageId", packageId)
            .getResultStream()
            .findFirst();
    }

    /** Persists definition, submission, and explicit acceptance of an output. */
    @Override
    public PackageDeliverable saveDeliverable(PackageDeliverable deliverable) {
        return entityManager.merge(deliverable);
    }

    /** Removes a draft output after its removal has been recorded in activity history. */
    @Override
    public void deleteDeliverable(PackageDeliverable deliverable) {
        entityManager.remove(deliverable);
    }

    /** Every SUBMITTED, deemed-enabled deliverable across all events; the sweep
     *  then filters these by each one's event-aware deemed deadline. */
    @Override
    public List<PackageDeliverable> findSubmittedDeemedCandidates() {
        return entityManager.createQuery("""
                select d from PackageDeliverable d
                where d.status = :status and d.deemedAcceptanceEnabled = true
                """, PackageDeliverable.class)
            .setParameter("status", PackageDeliverableStatus.SUBMITTED)
            .getResultList();
    }

    /** Loads a package by id alone; used by the tenant-agnostic sweep. */
    @Override
    public Optional<DeliveryPackage> findPackageById(UUID packageId) {
        return Optional.ofNullable(entityManager.find(DeliveryPackage.class, packageId));
    }

    /** Returns the append-only facts used to calculate all commercial totals. */
    @Override
    public List<CommercialLedgerEntry> findLedgerEntriesByBudgetId(UUID budgetId) {
        return entityManager.createQuery("""
                select e from CommercialLedgerEntry e
                where e.commercialBudgetId = :budgetId
                order by e.createdAt asc
                """, CommercialLedgerEntry.class)
            .setParameter("budgetId", budgetId)
            .getResultList();
    }

    /** Loads only the append-only commercial facts visible in one package workspace. */
    @Override
    public List<CommercialLedgerEntry> findLedgerEntriesByPackageId(UUID packageId) {
        return entityManager.createQuery("""
                select e from CommercialLedgerEntry e
                where e.deliveryPackageId = :packageId
                order by e.createdAt asc
                """, CommercialLedgerEntry.class)
            .setParameter("packageId", packageId)
            .getResultList();
    }

    /** Appends a commercial fact; application services never update prior entries. */
    @Override
    public CommercialLedgerEntry saveLedgerEntry(CommercialLedgerEntry entry) {
        return entityManager.merge(entry);
    }

    /** Persists an immutable snapshot accepted at the Coordination gate. */
    @Override
    public CommercialBaselineVersion saveBaselineVersion(
        CommercialBaselineVersion baselineVersion
    ) {
        return entityManager.merge(baselineVersion);
    }

    /** Loads the immutable plan version Control must compare the live plan against. */
    @Override
    public Optional<CommercialBaselineVersion> findLatestBaselineVersionByPlanId(
        UUID coordinationPlanId
    ) {
        return entityManager.createQuery("""
                select b from CommercialBaselineVersion b
                where b.coordinationPlanId = :coordinationPlanId
                order by b.versionNumber desc
                """, CommercialBaselineVersion.class)
            .setParameter("coordinationPlanId", coordinationPlanId)
            .setMaxResults(1)
            .getResultStream()
            .findFirst();
    }

    /**
     * Runs the repeated event-unique lookup without exposing JPA query types
     * through the application port.
     */
    private <T> Optional<T> singleResult(String jpql, Class<T> type, UUID eventId) {
        return entityManager.createQuery(jpql, type)
            .setParameter("eventId", eventId)
            .getResultStream()
            .findFirst();
    }

    /** Counts package-owned rows without leaking persistence queries into application logic. */
    private long countByPackage(Class<?> type, String field, UUID packageId) {
        return entityManager.createQuery(
                "select count(item) from " + type.getSimpleName()
                    + " item where item." + field + " = :packageId",
                Long.class
            )
            .setParameter("packageId", packageId)
            .getSingleResult();
    }

    /** Counts graph edges where the package participates on either side. */
    private long dependencyCount(UUID packageId) {
        return entityManager.createQuery("""
                select count(item) from PackageDependency item
                where item.predecessorPackageId = :packageId
                   or item.successorPackageId = :packageId
                """, Long.class)
            .setParameter("packageId", packageId)
            .getSingleResult();
    }
}
