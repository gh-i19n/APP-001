package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.CoordinationCommercialQueryService;
import org.i19n.eventorch.modules.event.planning.application.extraction.CommercialPositionCalculator;
import org.i19n.eventorch.modules.event.planning.application.extraction.DeemedAcceptanceEvaluator;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.WorkItem;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBudget;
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
import java.util.UUID;

/**
 * HTTP response for the package-centred Coordination workspace. Domain entities
 * are mapped into explicit records so controllers never expose JPA objects.
 */
public record CoordinationCommercialWorkspaceResponse(
    UUID eventId,
    CommercialGuardrailDto guardrail,
    CoordinationPlanDto plan,
    CommercialBudgetDto budget,
    CommercialPositionCalculator.CommercialPosition position,
    List<CommercialLedgerEntryDto> ledgerEntries,
    List<DeliveryPackageDto> packages,
    List<PackageDependencyDto> dependencies
) {
    /** Maps the application read model into the public API contract. */
    public static CoordinationCommercialWorkspaceResponse from(
        CoordinationCommercialQueryService.Workspace workspace,
        DeemedAcceptanceEvaluator deemedAcceptanceEvaluator
    ) {
        return new CoordinationCommercialWorkspaceResponse(
            workspace.eventId(),
            CommercialGuardrailDto.from(workspace.guardrail()),
            CoordinationPlanDto.from(workspace.coordinationPlan()),
            CommercialBudgetDto.from(workspace.commercialBudget()),
            workspace.commercialPosition(),
            workspace.ledgerEntries().stream().map(CommercialLedgerEntryDto::from).toList(),
            workspace.packages().stream()
                .map(view -> DeliveryPackageDto.from(
                    view, workspace.eventStartDate(), deemedAcceptanceEvaluator))
                .toList(),
            workspace.dependencies().stream().map(PackageDependencyDto::from).toList()
        );
    }

    /** Concept-stage commercial boundary projection. */
    public record CommercialGuardrailDto(
        UUID id,
        long version,
        String currency,
        java.math.BigDecimal targetAmount,
        java.math.BigDecimal ceilingAmount,
        String assumptions,
        String status,
        java.time.Instant confirmedAt
    ) {
        /** Maps a nullable guardrail into its API shape. */
        static CommercialGuardrailDto from(CommercialGuardrail item) {
            return item == null ? null : new CommercialGuardrailDto(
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

    /** Coordination portfolio state projection. */
    public record CoordinationPlanDto(
        UUID id,
        long version,
        String status,
        Integer conceptBaselineVersion,
        int latestBaselineVersion
    ) {
        /** Maps a nullable plan into its API shape. */
        static CoordinationPlanDto from(CoordinationPlan item) {
            return item == null ? null : new CoordinationPlanDto(
                item.getId(),
                item.getVersion(),
                item.getStatus().name(),
                item.getConceptBaselineVersion(),
                item.getLatestBaselineVersion()
            );
        }
    }

    /** Executable budget authority projection. */
    public record CommercialBudgetDto(
        UUID id,
        long version,
        String currency,
        java.math.BigDecimal authorisedAmount,
        java.math.BigDecimal contingencyAmount,
        String status,
        int latestBaselineVersion
    ) {
        /** Maps a nullable replacement budget into its API shape. */
        static CommercialBudgetDto from(CommercialBudget item) {
            return item == null ? null : new CommercialBudgetDto(
                item.getId(),
                item.getVersion(),
                item.getCurrency(),
                item.getAuthorisedAmount(),
                item.getContingencyAmount(),
                item.getStatus().name(),
                item.getLatestBaselineVersion()
            );
        }
    }

    /** Complete package workspace projection. */
    public record DeliveryPackageDto(
        UUID id,
        long version,
        String packageCode,
        String name,
        String outcome,
        String scope,
        String deliveryStrategy,
        String lifecycleStatus,
        String health,
        String budgetTreatment,
        String reportingCategory,
        String sourceType,
        String sourceReference,
        java.time.LocalDate targetStartDate,
        java.time.LocalDate targetEndDate,
        String scheduleWindow,
        List<PackageAssignmentDto> assignments,
        List<PackageAllocationDto> allocations,
        List<ServiceEngagementDto> serviceEngagements,
        List<PackageDeliverableDto> deliverables,
        List<PackageTaskDto> tasks,
        boolean deletable,
        boolean readyToAccept
    ) {
        /**
         * Maps one package and all of its operational children. The event start
         * date and evaluator are threaded down so each deliverable can carry its
         * computed, event-aware deemed-acceptance deadline.
         */
        static DeliveryPackageDto from(
            CoordinationCommercialQueryService.PackageView view,
            java.time.LocalDate eventStart,
            DeemedAcceptanceEvaluator deemedAcceptanceEvaluator
        ) {
            DeliveryPackage item = view.deliveryPackage();
            return new DeliveryPackageDto(
                item.getId(),
                item.getVersion(),
                item.getPackageCode(),
                item.getName(),
                item.getOutcome(),
                item.getScope(),
                item.getDeliveryStrategy().name(),
                item.getLifecycleStatus().name(),
                item.getHealth().name(),
                item.getBudgetTreatment().name(),
                item.getReportingCategory(),
                item.getSourceType(),
                item.getSourceReference(),
                item.getTargetStartDate(),
                item.getTargetEndDate(),
                item.getScheduleWindow().name(),
                view.assignments().stream().map(PackageAssignmentDto::from).toList(),
                view.allocations().stream().map(PackageAllocationDto::from).toList(),
                view.serviceEngagements().stream().map(ServiceEngagementDto::from).toList(),
                view.deliverables().stream()
                    .map(deliverable -> PackageDeliverableDto.from(
                        deliverable, eventStart, deemedAcceptanceEvaluator))
                    .toList(),
                view.tasks().stream().map(PackageTaskDto::from).toList(),
                view.deletable(),
                view.readyToAccept()
            );
        }
    }

    /** Package-to-package graph edge projection for timeline and dependency views. */
    public record PackageDependencyDto(
        UUID id,
        long version,
        UUID predecessorPackageId,
        UUID successorPackageId,
        String dependencyType,
        int lagDays,
        boolean blocking,
        String criticality,
        String status,
        String reason
    ) {
        /** Maps one package graph edge into its API shape. */
        static PackageDependencyDto from(PackageDependency item) {
            return new PackageDependencyDto(
                item.getId(),
                item.getVersion(),
                item.getPredecessorPackageId(),
                item.getSuccessorPackageId(),
                item.getDependencyType().name(),
                item.getLagDays(),
                item.isBlocking(),
                item.getCriticality().name(),
                item.getStatus().name(),
                item.getReason()
            );
        }
    }

    /** Package-level accountability projection. */
    public record PackageAssignmentDto(
        UUID id,
        UUID teamMemberId,
        String role,
        java.time.Instant assignedAt
    ) {
        /** Maps a current package assignment. */
        static PackageAssignmentDto from(PackageAssignment item) {
            return new PackageAssignmentDto(
                item.getId(),
                item.getTeamMemberId(),
                item.getAssignmentRole().name(),
                item.getAssignedAt()
            );
        }
    }

    /** Package funding reservation projection. */
    public record PackageAllocationDto(
        UUID id,
        long version,
        String label,
        String fundingTreatment,
        java.math.BigDecimal amount,
        String notes
    ) {
        /** Maps one active allocation. */
        static PackageAllocationDto from(PackageAllocation item) {
            return new PackageAllocationDto(
                item.getId(),
                item.getVersion(),
                item.getLabel(),
                item.getFundingTreatment().name(),
                item.getAmount(),
                item.getNotes()
            );
        }
    }

    /** External provider relationship projection. */
    public record ServiceEngagementDto(
        UUID id,
        long version,
        String name,
        String brief,
        java.math.BigDecimal estimatedAmount,
        String lifecycleStatus,
        UUID providerId,
        java.time.LocalDate targetDeliveryDate
    ) {
        /** Maps one active provider engagement. */
        static ServiceEngagementDto from(ServiceEngagement item) {
            return new ServiceEngagementDto(
                item.getId(),
                item.getVersion(),
                item.getName(),
                item.getBrief(),
                item.getEstimatedAmount(),
                item.getLifecycleStatus().name(),
                item.getProviderId(),
                item.getTargetDeliveryDate()
            );
        }
    }

    /** Accepted-output projection. */
    public record PackageDeliverableDto(
        UUID id,
        long version,
        UUID serviceEngagementId,
        String name,
        String description,
        String acceptanceCriteria,
        String status,
        UUID ownerTeamMemberId,
        java.time.LocalDate dueDate,
        java.time.Instant acceptedAt,
        String timingProfile,
        java.time.Instant submittedAt,
        boolean deemedAcceptanceEnabled,
        int deemedAcceptanceDays,
        String acceptanceMethod,
        java.time.Instant deemedDeadline
    ) {
        /**
         * Maps one package deliverable, computing its event-aware deemed deadline
         * (null unless it is a live deemed-acceptance candidate — SUBMITTED,
         * deemed-enabled, and with a submission time).
         */
        static PackageDeliverableDto from(
            PackageDeliverable item,
            java.time.LocalDate eventStart,
            DeemedAcceptanceEvaluator deemedAcceptanceEvaluator
        ) {
            return new PackageDeliverableDto(
                item.getId(),
                item.getVersion(),
                item.getServiceEngagementId(),
                item.getName(),
                item.getDescription(),
                item.getAcceptanceCriteria(),
                item.getStatus().name(),
                item.getOwnerTeamMemberId(),
                item.getDueDate(),
                item.getAcceptedAt(),
                item.getTimingProfile().name(),
                item.getSubmittedAt(),
                item.isDeemedAcceptanceEnabled(),
                item.getDeemedAcceptanceDays(),
                item.getAcceptanceMethod() == null ? null : item.getAcceptanceMethod().name(),
                deemedAcceptanceEvaluator.deemedDeadline(item, eventStart).orElse(null)
            );
        }
    }

    /** Person-level package task projection. */
    public record PackageTaskDto(
        UUID id,
        long version,
        String title,
        String description,
        String status,
        String priority,
        UUID assignedTo,
        java.time.LocalDate dueDate
    ) {
        /** Maps one shared WorkItem beneath the package. */
        static PackageTaskDto from(WorkItem item) {
            return new PackageTaskDto(
                item.getId(),
                item.getVersion(),
                item.getTitle(),
                item.getDescription(),
                item.getStatus(),
                item.getPriority(),
                item.getAssignedTo(),
                item.getDueDate()
            );
        }
    }

    /** Append-only financial fact projection. */
    public record CommercialLedgerEntryDto(
        UUID id,
        UUID deliveryPackageId,
        UUID serviceEngagementId,
        UUID supersedesEntryId,
        String entryType,
        String status,
        java.math.BigDecimal amount,
        String currency,
        String reference,
        String description,
        java.time.LocalDate effectiveDate,
        java.time.Instant createdAt
    ) {
        /** Maps one ledger fact without exposing its JPA entity. */
        static CommercialLedgerEntryDto from(CommercialLedgerEntry item) {
            return new CommercialLedgerEntryDto(
                item.getId(),
                item.getDeliveryPackageId(),
                item.getServiceEngagementId(),
                item.getSupersedesEntryId(),
                item.getEntryType().name(),
                item.getStatus().name(),
                item.getAmount(),
                item.getCurrency(),
                item.getReference(),
                item.getDescription(),
                item.getEffectiveDate(),
                item.getCreatedAt()
            );
        }
    }
}
