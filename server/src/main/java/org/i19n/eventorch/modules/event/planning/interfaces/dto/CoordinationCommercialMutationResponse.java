package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialGuardrail;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialLedgerEntry;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageAllocation;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDependency;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDecision;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceDependency;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.UUID;

/**
 * Provides explicit, small mutation responses so controllers do not expose
 * persistence entities or rebuild the complete workspace after every command.
 */
public final class CoordinationCommercialMutationResponse {

    /** Prevents construction of this DTO namespace. */
    private CoordinationCommercialMutationResponse() {}

    /** Concept guardrail mutation result. */
    public record Guardrail(
        UUID id,
        long version,
        String currency,
        BigDecimal targetAmount,
        BigDecimal ceilingAmount,
        String assumptions,
        String status,
        Instant confirmedAt
    ) {
        /** Maps the guardrail entity into its public response. */
        public static Guardrail from(CommercialGuardrail item) {
            return new Guardrail(
                item.getId(),
                item.getVersion(),
                item.getCurrency(),
                item.getTargetAmount(),
                item.getCeilingAmount(),
                item.getAssumptions(),
                item.getStatus().name(),
                item.getConfirmedAt()
            );
        }
    }

    /** Delivery-package command result. */
    public record Package(
        UUID id,
        long version,
        String packageCode,
        String name,
        String deliveryStrategy,
        String lifecycleStatus,
        String health,
        String budgetTreatment,
        String scheduleWindow
    ) {
        /** Maps the package entity into its public response. */
        public static Package from(DeliveryPackage item) {
            return new Package(
                item.getId(),
                item.getVersion(),
                item.getPackageCode(),
                item.getName(),
                item.getDeliveryStrategy().name(),
                item.getLifecycleStatus().name(),
                item.getHealth().name(),
                item.getBudgetTreatment().name(),
                item.getScheduleWindow() == null ? null : item.getScheduleWindow().name()
            );
        }
    }

    /** Package dependency command result. */
    public record Dependency(
        UUID id,
        long version,
        UUID predecessorPackageId,
        UUID successorPackageId,
        UUID ownerPackageMemberId,
        String dependencyType,
        int lagDays,
        boolean blocking,
        String criticality,
        String status,
        String fulfillmentNote,
        org.i19n.eventorch.modules.event.planning.domain.coordination.DependencyHandoff handoff
    ) {
        /** Maps one package dependency into the small mutation response. */
        public static Dependency from(PackageDependency item) {
            return new Dependency(
                item.getId(),
                item.getVersion(),
                item.getPredecessorPackageId(),
                item.getSuccessorPackageId(),
                item.getOwnerPackageMemberId(),
                item.getDependencyType().name(),
                item.getLagDays(),
                item.isBlocking(),
                item.getCriticality().name(),
                item.getStatus().name(),
                item.getFulfillmentNote(), item.getHandoff()
            );
        }
    }

    /** Service-to-service dependency command result. */
    public record ServiceDependencyResult(
        UUID id,
        long version,
        UUID predecessorServiceId,
        UUID successorServiceId,
        boolean blocking,
        String status,
        String reason,
        org.i19n.eventorch.modules.event.planning.domain.coordination.DependencyHandoff handoff
    ) {
        public static ServiceDependencyResult from(ServiceDependency item) {
            return new ServiceDependencyResult(
                item.getId(), item.getVersion(), item.getPredecessorServiceId(),
                item.getSuccessorServiceId(), item.isBlocking(), item.getStatus().name(), item.getReason(), item.getHandoff());
        }
    }

    /** Package decision command result. */
    public record Decision(
        UUID id,
        long version,
        UUID deliveryPackageId,
        UUID ownerPackageMemberId,
        String title,
        LocalDate dueDate,
        String status,
        String resolution,
        Instant resolvedAt
    ) {
        /** Maps one operational decision into its mutation response. */
        public static Decision from(PackageDecision item) {
            return new Decision(
                item.getId(), item.getVersion(), item.getDeliveryPackageId(),
                item.getOwnerPackageMemberId(), item.getTitle(), item.getDueDate(),
                item.getStatus().name(), item.getResolution(), item.getResolvedAt()
            );
        }
    }

    /** Package allocation command result. */
    public record Allocation(
        UUID id,
        long version,
        UUID deliveryPackageId,
        String label,
        String fundingTreatment,
        BigDecimal amount
    ) {
        /** Maps an allocation entity into its public response. */
        public static Allocation from(PackageAllocation item) {
            return new Allocation(
                item.getId(),
                item.getVersion(),
                item.getDeliveryPackageId(),
                item.getLabel(),
                item.getFundingTreatment().name(),
                item.getAmount()
            );
        }
    }

    /** Commercial ledger append result. */
    public record LedgerEntry(
        UUID id,
        UUID deliveryPackageId,
        String entryType,
        String status,
        BigDecimal amount,
        String currency
    ) {
        /** Maps an append-only ledger entity into its public response. */
        public static LedgerEntry from(CommercialLedgerEntry item) {
            return new LedgerEntry(
                item.getId(),
                item.getDeliveryPackageId(),
                item.getEntryType().name(),
                item.getStatus().name(),
                item.getAmount(),
                item.getCurrency()
            );
        }
    }

    /** External service-engagement command result. */
    public record Engagement(
        UUID id,
        long version,
        UUID deliveryPackageId,
        String name,
        String completionCheck,
        String sourcingRoute,
        java.math.BigDecimal estimatedAmount,
        String lifecycleStatus,
        UUID providerId,
        UUID coordinatorPackageMemberId
    ) {
        /** Maps a provider engagement into its public response. */
        public static Engagement from(ServiceEngagement item) {
            return new Engagement(
                item.getId(),
                item.getVersion(),
                item.getDeliveryPackageId(),
                item.getName(),
                item.getCompletionCheck(),
                item.getSourcingRoute().name(),
                item.getEstimatedAmount(),
                item.getLifecycleStatus().name(),
                item.getProviderId(),
                item.getCoordinatorPackageMemberId()
            );
        }
    }

    /** Package deliverable command result. */
    public record Deliverable(
        UUID id,
        long version,
        UUID deliveryPackageId,
        String name,
        String status,
        UUID ownerPackageMemberId,
        LocalDate dueDate,
        Instant acceptedAt,
        String timingProfile,
        Instant submittedAt,
        boolean deemedAcceptanceEnabled,
        int deemedAcceptanceDays,
        String acceptanceMethod
    ) {
        /** Maps a deliverable into its public response. */
        public static Deliverable from(PackageDeliverable item) {
            return new Deliverable(
                item.getId(),
                item.getVersion(),
                item.getDeliveryPackageId(),
                item.getName(),
                item.getStatus().name(),
                item.getOwnerPackageMemberId(),
                item.getDueDate(),
                item.getAcceptedAt(),
                item.getTimingProfile().name(),
                item.getSubmittedAt(),
                item.isDeemedAcceptanceEnabled(),
                item.getDeemedAcceptanceDays(),
                item.getAcceptanceMethod() == null ? null : item.getAcceptanceMethod().name()
            );
        }
    }

    /** Package task command result. */
    public record Task(
        UUID id,
        long version,
        UUID deliveryPackageId,
        String title,
        String status,
        String blockedReason,
        String priority,
        UUID assignedTo,
        UUID assignedPackageMemberId,
        LocalDate dueDate
    ) {
        /** Maps a shared Task into its package-task response. */
        public static Task from(org.i19n.eventorch.modules.event.planning.domain.collaboration.Task item) {
            return new Task(
                item.getId(),
                item.getVersion(),
                item.getParentContextId(),
                item.getTitle(),
                item.getStatus(),
                item.getBlockedReason(),
                item.getPriority(),
                item.getAssignedTo(),
                item.getAssignedPackageMemberId(),
                item.getDueDate()
            );
        }
    }
}
