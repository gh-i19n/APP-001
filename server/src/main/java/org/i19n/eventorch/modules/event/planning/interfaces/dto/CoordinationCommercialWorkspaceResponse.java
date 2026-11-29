package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.CoordinationCommercialQueryService;
import org.i19n.eventorch.modules.event.planning.application.extraction.CommercialPositionCalculator;
import org.i19n.eventorch.modules.event.planning.application.extraction.DeemedAcceptanceEvaluator;
import org.i19n.eventorch.modules.event.planning.application.extraction.PackageSubmissionReadinessEvaluator;
import org.i19n.eventorch.modules.event.planning.application.extraction.PackageConditionEvaluator;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.coordination.CommercialBudget;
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
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageScheduleWindow;

import java.util.List;
import java.util.UUID;

/**
 * HTTP response for the package-centred Coordination workspace. Domain entities
 * are mapped into explicit records so controllers never expose JPA objects.
 */
public record CoordinationCommercialWorkspaceResponse(
    UUID eventId,
    String eventTimezone,
    boolean eventTimezoneConfigured,
    CommercialGuardrailDto guardrail,
    CoordinationPlanDto plan,
    CommercialBudgetDto budget,
    CommercialPositionCalculator.CommercialPosition position,
    List<CommercialLedgerEntryDto> ledgerEntries,
    List<DeliveryPackageDto> packages,
    List<PackageDependencyDto> dependencies,
    List<ServiceDependencyDto> serviceDependencies
) {
    /** Maps the application read model into the public API contract. */
    public static CoordinationCommercialWorkspaceResponse from(
        CoordinationCommercialQueryService.Workspace workspace,
        DeemedAcceptanceEvaluator deemedAcceptanceEvaluator,
        boolean includeLedgerEntries
    ) {
        return new CoordinationCommercialWorkspaceResponse(
            workspace.eventId(),
            workspace.eventTimezone(),
            workspace.eventToday() != null,
            CommercialGuardrailDto.from(workspace.guardrail()),
            CoordinationPlanDto.from(workspace.coordinationPlan()),
            CommercialBudgetDto.from(workspace.commercialBudget()),
            workspace.commercialPosition(),
            includeLedgerEntries
                ? workspace.ledgerEntries().stream().map(CommercialLedgerEntryDto::from).toList()
                : List.of(),
            workspace.packages().stream()
                .map(view -> DeliveryPackageDto.from(
                    view, workspace.eventStartDate(), workspace.eventEndDate(), workspace.eventTimezone(),
                    workspace.eventToday(), deemedAcceptanceEvaluator))
                .toList(),
            workspace.dependencies().stream().map(PackageDependencyDto::from).toList(),
            workspace.serviceDependencies().stream().map(ServiceDependencyDto::from).toList()
        );
    }

    /** Scoped response for a single package route. */
    public record PackageWorkspaceResponse(
        UUID eventId,
        String eventTimezone,
        boolean eventTimezoneConfigured,
        CommercialGuardrailDto guardrail,
        CoordinationPlanDto plan,
        CommercialBudgetDto budget,
        List<PackageOptionDto> packages,
        DeliveryPackageDto deliveryPackage,
        List<PackageDependencyDto> dependencies,
        List<ServiceDependencyDto> serviceDependencies
    ) {
        /** Maps only the selected package, related handoffs, and package choices. */
        public static PackageWorkspaceResponse from(
            CoordinationCommercialQueryService.PackageWorkspace workspace,
            DeemedAcceptanceEvaluator deemedAcceptanceEvaluator
        ) {
            return new PackageWorkspaceResponse(
                workspace.eventId(),
                workspace.eventTimezone(),
                workspace.eventToday() != null,
                CommercialGuardrailDto.from(workspace.guardrail()),
                CoordinationPlanDto.from(workspace.coordinationPlan()),
                CommercialBudgetDto.from(workspace.commercialBudget()),
                workspace.packages().stream().map(PackageOptionDto::from).toList(),
                DeliveryPackageDto.from(
                    workspace.packageView(),
                    workspace.eventStartDate(),
                    workspace.eventEndDate(),
                    workspace.eventTimezone(),
                    workspace.eventToday(),
                    deemedAcceptanceEvaluator),
                workspace.dependencies().stream().map(PackageDependencyDto::from).toList(),
                workspace.serviceDependencies().stream()
                    .map(ServiceDependencyDto::from).toList()
            );
        }
    }

    /** Minimal other-package identity used in the handoff selector. */
    public record PackageOptionDto(
        UUID id,
        String name,
        String lifecycleStatus,
        List<ServiceOptionDto> services
    ) {
        static PackageOptionDto from(CoordinationCommercialQueryService.PackageOption item) {
            return new PackageOptionDto(
                item.id(), item.name(), item.lifecycleStatus().name(),
                item.serviceEngagements().stream().map(ServiceOptionDto::from).toList());
        }
    }

    /** Service identity paired with its package for unambiguous handoff selection. */
    public record ServiceOptionDto(UUID id, String name) {
        static ServiceOptionDto from(ServiceEngagement item) {
            return new ServiceOptionDto(item.getId(), item.getName());
        }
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
        int latestBaselineVersion,
        String dependencySetupStatus
    ) {
        /** Maps a nullable plan into its API shape. */
        static CoordinationPlanDto from(CoordinationPlan item) {
            return item == null ? null : new CoordinationPlanDto(
                item.getId(),
                item.getVersion(),
                item.getStatus().name(),
                item.getConceptBaselineVersion(),
                item.getLatestBaselineVersion(),
                item.getDependencySetupStatus().name()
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
        String healthReason,
        List<PackageConditionSignalDto> conditionSignals,
        String reviewFeedback,
        String budgetTreatment,
        String reportingCategory,
        String sourceType,
        String sourceReference,
        java.time.LocalDate targetStartDate,
        java.time.LocalDate targetEndDate,
        String scheduleWindow,
        List<PackageTeamMemberDto> packageTeam,
        List<PackageAllocationDto> allocations,
        List<ServiceEngagementDto> serviceEngagements,
        List<PackageDeliverableDto> deliverables,
        List<PackageTaskDto> tasks,
        List<PackageDecisionDto> decisions,
        List<PackageDependencyDto> dependencies,
        PackageCommercialPositionDto commercialPosition,
        PackageAttentionDto attention,
        boolean deletable,
        boolean readyToAccept,
        PackageSubmissionReadinessDto submissionReadiness
    ) {
        /**
         * Maps one package and all of its operational children. The event start
         * date and evaluator are threaded down so each deliverable can carry its
         * computed, event-aware deemed-acceptance deadline.
         */
        static DeliveryPackageDto from(
            CoordinationCommercialQueryService.PackageView view,
            java.time.LocalDate eventStart,
            java.time.LocalDate eventEnd,
            String eventTimezone,
            java.time.LocalDate eventToday,
            DeemedAcceptanceEvaluator deemedAcceptanceEvaluator
        ) {
            DeliveryPackage item = view.deliveryPackage();
            var condition = PackageConditionEvaluator.evaluate(
                item,
                view.serviceEngagements(),
                view.deliverables(),
                view.tasks(),
                view.decisions(),
                eventToday);
            PackageAttentionDto attention = PackageAttentionDto.from(
                view.tasks(), view.decisions(), view.dependencies(), item.getId(), eventToday);
            var submissionReadiness = PackageSubmissionReadinessEvaluator.evaluate(view, eventStart);
            return new DeliveryPackageDto(
                item.getId(),
                item.getVersion(),
                item.getPackageCode(),
                item.getName(),
                item.getOutcome(),
                item.getScope(),
                item.getDeliveryStrategy().name(),
                item.getLifecycleStatus().name(),
                condition.health().name(),
                item.getHealthReason(),
                condition.signals().stream()
                    .map(signal -> new PackageConditionSignalDto(
                        signal.sourceType(), signal.sourceId(), signal.title(), signal.detail(),
                        signal.tab(), signal.severity().name()))
                    .toList(),
                item.getReviewFeedback(),
                item.getBudgetTreatment().name(),
                item.getReportingCategory(),
                item.getSourceType(),
                item.getSourceReference(),
                item.getTargetStartDate(),
                item.getTargetEndDate(),
                scheduleWindowName(item.getScheduleWindow()),
                view.packageTeam().stream().map(PackageTeamMemberDto::from).toList(),
                view.allocations().stream().map(PackageAllocationDto::from).toList(),
                view.serviceEngagements().stream()
                    .map(ServiceEngagementDto::from).toList(),
                view.deliverables().stream()
                    .map(deliverable -> PackageDeliverableDto.from(
                        deliverable, eventStart, eventTimezone, deemedAcceptanceEvaluator))
                    .toList(),
                view.tasks().stream().map(PackageTaskDto::from).toList(),
                view.decisions().stream()
                    .map(decision -> PackageDecisionDto.from(decision, eventToday)).toList(),
                view.dependencies().stream().map(PackageDependencyDto::from).toList(),
                PackageCommercialPositionDto.from(view.commercialPosition()),
                attention,
                view.deletable(),
                view.readyToAccept(),
                PackageSubmissionReadinessDto.from(submissionReadiness)
            );
        }
    }

    /** A child record that currently raises this package's condition. */
    public record PackageConditionSignalDto(
        String sourceType,
        UUID sourceId,
        String title,
        String detail,
        String tab,
        String severity
    ) {}

    /** Canonical package-specific checks used by both the UI and submit guard. */
    public record PackageSubmissionReadinessDto(
        boolean readyToSubmit,
        List<PackageSubmissionCheckDto> checks
    ) {
        static PackageSubmissionReadinessDto from(
            PackageSubmissionReadinessEvaluator.Assessment assessment
        ) {
            return new PackageSubmissionReadinessDto(
                assessment.readyToSubmit(),
                assessment.checks().stream()
                    .map(check -> new PackageSubmissionCheckDto(
                        check.code(),
                        check.label(),
                        check.detail(),
                        check.tab(),
                        check.complete()))
                    .toList());
        }
    }

    /** A package submission requirement and its recovery destination. */
    public record PackageSubmissionCheckDto(
        String code,
        String label,
        String detail,
        String tab,
        boolean complete
    ) {}

    /**
     * Package-level attention projection. It combines task exceptions, overdue
     * decisions, and unowned handoffs into one accountable next action without
     * copying or replacing any of those source records.
     */
    public record PackageAttentionDto(
        String state,
        int totalTasks,
        int completedTasks,
        int inProgressTasks,
        int blockedTasks,
        int unassignedTasks,
        String nextAction,
        String nextActionTab,
        List<PackageAttentionTaskDto> items
    ) {
        /** Builds attention from the canonical package responsibility records. */
        static PackageAttentionDto from(
            List<Task> tasks,
            List<PackageDecision> decisions,
            List<PackageDependency> dependencies,
            UUID packageId,
            java.time.LocalDate eventToday
        ) {
            int completed = count(tasks, "DONE");
            int inProgress = count(tasks, "IN_PROGRESS");
            int blocked = count(tasks, "BLOCKED");
            int unassigned = (int) tasks.stream()
                .filter(task -> task.getAssignedPackageMemberId() == null)
                .filter(task -> !"DONE".equals(task.getStatus()))
                .count();
            List<PackageAttentionTaskDto> items = tasks.stream()
                .filter(task -> !"DONE".equals(task.getStatus())
                    && !"CANCELLED".equals(task.getStatus()))
                .map(PackageAttentionTaskDto::from)
                .toList();
            boolean overdueDecision = decisions.stream()
                .anyMatch(item -> "OPEN".equals(item.getStatus().name())
                    && eventToday != null
                    && item.getDueDate() != null
                    && item.getDueDate().isBefore(eventToday));
            boolean unownedDependency = dependencies.stream()
                .anyMatch(item -> item.getPredecessorPackageId().equals(packageId)
                    && "ACTIVE".equals(item.getStatus().name())
                    && item.getOwnerPackageMemberId() == null);
            String state = blocked > 0
                ? "BLOCKED"
                : overdueDecision || unownedDependency
                    ? "NEEDS_ATTENTION"
                    : inProgress > 0 ? "IN_PROGRESS" : "CLEAR";
            String nextAction = blocked > 0
                ? "Resolve or reassign the blocked task(s)."
                : overdueDecision
                        ? "Record the overdue decision or explain why it is no longer required."
                        : unownedDependency
                            ? "Assign an owner to the active dependency this package enables."
                : unassigned > 0
                    ? "Assign the unowned task(s) before delivery moves on."
                    : inProgress > 0
                        ? "Keep the active delivery work moving."
                        : tasks.isEmpty()
                            ? "Define the first delivery task."
                            : "No task, decision, or dependency needs attention.";
            String nextActionTab = blocked > 0 ? "outputs"
                : overdueDecision ? "decisions"
                : unownedDependency ? "dependencies" : "outputs";
            return new PackageAttentionDto(
                state,
                tasks.size(),
                completed,
                inProgress,
                blocked,
                unassigned,
                nextAction,
                nextActionTab,
                items
            );
        }

        /** Counts tasks in one canonical collaboration state. */
        private static int count(List<Task> tasks, String status) {
            return (int) tasks.stream()
                .filter(task -> status.equals(task.getStatus()))
                .count();
        }
    }

    /** The task facts an accountable planner needs to choose the next action. */
    public record PackageAttentionTaskDto(
        UUID id,
        String title,
        String status,
        String blockedReason,
        String priority,
        UUID assignedTo,
        UUID assignedPackageMemberId,
        java.time.LocalDate dueDate
    ) {
        /** Maps one open package task into the attention list. */
        static PackageAttentionTaskDto from(Task task) {
            return new PackageAttentionTaskDto(
                task.getId(),
                task.getTitle(),
                task.getStatus(),
                task.getBlockedReason(),
                task.getPriority(),
                task.getAssignedTo(),
                task.getAssignedPackageMemberId(),
                task.getDueDate()
            );
        }
    }

    /** Package-to-package graph edge projection for timeline and dependency views. */
    public record PackageDependencyDto(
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
        String reason,
        String fulfillmentNote,
        org.i19n.eventorch.modules.event.planning.domain.coordination.DependencyHandoff handoff
    ) {
        /** Maps one package graph edge into its API shape. */
        static PackageDependencyDto from(PackageDependency item) {
            return new PackageDependencyDto(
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
                item.getReason(),
                item.getFulfillmentNote(), item.getHandoff()
            );
        }
    }

    public record ServiceDependencyDto(
        UUID id,
        long version,
        UUID predecessorServiceId,
        UUID successorServiceId,
        boolean blocking,
        String status,
        String reason,
        org.i19n.eventorch.modules.event.planning.domain.coordination.DependencyHandoff handoff
    ) {
        static ServiceDependencyDto from(ServiceDependency item) {
            return new ServiceDependencyDto(
                item.getId(), item.getVersion(), item.getPredecessorServiceId(),
                item.getSuccessorServiceId(), item.isBlocking(), item.getStatus().name(), item.getReason(), item.getHandoff());
        }
    }

    /** One package-owned operational decision and its retained outcome. */
    public record PackageDecisionDto(
        UUID id,
        long version,
        String title,
        String context,
        UUID ownerPackageMemberId,
        java.time.LocalDate dueDate,
        boolean overdue,
        String status,
        String resolution,
        UUID resolvedBy,
        java.time.Instant resolvedAt
    ) {
        /** Maps the decision without interpreting its planner-entered outcome. */
        static PackageDecisionDto from(PackageDecision item, java.time.LocalDate eventToday) {
            return new PackageDecisionDto(
                item.getId(),
                item.getVersion(),
                item.getTitle(),
                item.getContext(),
                item.getOwnerPackageMemberId(),
                item.getDueDate(),
                "OPEN".equals(item.getStatus().name())
                    && eventToday != null
                    && item.getDueDate() != null
                    && item.getDueDate().isBefore(eventToday),
                item.getStatus().name(),
                item.getResolution(),
                item.getResolvedBy(),
                item.getResolvedAt()
            );
        }
    }

    /** One active member of the package operating team. */
    public record PackageTeamMemberDto(
        UUID id,
        UUID teamMemberId,
        String role,
        String responsibility,
        java.time.Instant joinedAt
    ) {
        /** Maps a current package-team membership. */
        static PackageTeamMemberDto from(PackageTeamMember item) {
            return new PackageTeamMemberDto(
                item.getId(),
                item.getTeamMemberId(),
                item.getRole().name(),
                item.getResponsibility(),
                item.getJoinedAt()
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

    /** Planner-facing package money position derived from funding and evidence. */
    public record PackageCommercialPositionDto(
        java.math.BigDecimal funding,
        java.math.BigDecimal estimated,
        java.math.BigDecimal quoted,
        java.math.BigDecimal forecast,
        java.math.BigDecimal committed,
        java.math.BigDecimal invoiced,
        java.math.BigDecimal paid,
        java.math.BigDecimal outstanding,
        java.math.BigDecimal remainingForecast,
        List<ServiceCostPositionDto> services
    ) {
        /** Maps the canonical calculator result without repeating its formulas. */
        static PackageCommercialPositionDto from(
            CommercialPositionCalculator.PackageCommercialPosition position
        ) {
            return new PackageCommercialPositionDto(
                position.funding(),
                position.estimated(),
                position.quoted(),
                position.forecast(),
                position.committed(),
                position.invoiced(),
                position.paid(),
                position.outstanding(),
                position.remainingForecast(),
                position.services().stream().map(ServiceCostPositionDto::from).toList()
            );
        }
    }

    /** One provider service's contribution to the package forecast. */
    public record ServiceCostPositionDto(
        UUID serviceEngagementId,
        String serviceName,
        java.math.BigDecimal estimated,
        java.math.BigDecimal quoted,
        java.math.BigDecimal forecast,
        java.math.BigDecimal committed,
        java.math.BigDecimal invoiced,
        java.math.BigDecimal paid,
        java.math.BigDecimal outstanding,
        String forecastBasis
    ) {
        /** Maps one canonical service-cost row. */
        static ServiceCostPositionDto from(
            CommercialPositionCalculator.ServiceCostPosition position
        ) {
            return new ServiceCostPositionDto(
                position.serviceEngagementId(),
                position.serviceName(),
                position.estimated(),
                position.quoted(),
                position.forecast(),
                position.committed(),
                position.invoiced(),
                position.paid(),
                position.outstanding(),
                position.forecastBasis()
            );
        }
    }

    /** External provider relationship projection. */
    public record ServiceEngagementDto(
        UUID id,
        long version,
        String name,
        String brief,
        String completionCheck,
        String sourcingRoute,
        String fulfilmentReference,
        String directBookingStatus,
        String directBookingProviderName,
        java.math.BigDecimal directBookingAmount,
        UUID directBookingOfferDocumentId,
        UUID directBookingAgreementDocumentId,
        String directBookingDecisionReason,
        UUID directBookingReviewedBy,
        java.time.Instant directBookingReviewedAt,
        java.math.BigDecimal estimatedAmount,
        String lifecycleStatus,
        UUID providerId,
        UUID coordinatorPackageMemberId,
        java.time.LocalDate targetDeliveryDate,
        String scheduleWindow
    ) {
        /** Maps one active provider engagement. */
        static ServiceEngagementDto from(ServiceEngagement item) {
            return new ServiceEngagementDto(
                item.getId(),
                item.getVersion(),
                item.getName(),
                item.getBrief(),
                item.getCompletionCheck(),
                item.getSourcingRoute().name(),
                item.getFulfilmentReference(),
                item.getDirectBookingStatus().name(),
                item.getDirectBookingProviderName(),
                item.getDirectBookingAmount(),
                item.getDirectBookingOfferDocumentId(),
                item.getDirectBookingAgreementDocumentId(),
                item.getDirectBookingDecisionReason(),
                item.getDirectBookingReviewedBy(),
                item.getDirectBookingReviewedAt(),
                item.getEstimatedAmount(),
                item.getLifecycleStatus().name(),
                item.getProviderId(),
                item.getCoordinatorPackageMemberId(),
                item.getTargetDeliveryDate(),
                scheduleWindowName(item.getScheduleWindow())
            );
        }
    }

    private static String scheduleWindowName(PackageScheduleWindow scheduleWindow) {
        return scheduleWindow == null ? null : scheduleWindow.name();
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
        UUID ownerPackageMemberId,
        java.time.LocalDate dueDate,
        java.time.Instant acceptedAt,
        String timingProfile,
        java.time.Instant submittedAt,
        String submissionEvidenceUrl,
        String submissionNote,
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
            String eventTimezone,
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
                item.getOwnerPackageMemberId(),
                item.getDueDate(),
                item.getAcceptedAt(),
                item.getTimingProfile().name(),
                item.getSubmittedAt(),
                item.getSubmissionEvidenceUrl(),
                item.getSubmissionNote(),
                item.isDeemedAcceptanceEnabled(),
                item.getDeemedAcceptanceDays(),
                item.getAcceptanceMethod() == null ? null : item.getAcceptanceMethod().name(),
                deemedAcceptanceEvaluator.deemedDeadline(item, eventStart, eventTimezone).orElse(null)
            );
        }
    }

    /** Person-level package task projection. */
    public record PackageTaskDto(
        UUID id,
        UUID contextId,
        long version,
        String title,
        String description,
        String status,
        String blockedReason,
        String priority,
        UUID assignedTo,
        UUID assignedPackageMemberId,
        java.time.LocalDate dueDate
    ) {
        /** Maps one shared Task beneath the package. */
        static PackageTaskDto from(Task item) {
            return new PackageTaskDto(
                item.getId(),
                item.getContextId(),
                item.getVersion(),
                item.getTitle(),
                item.getDescription(),
                item.getStatus(),
                item.getBlockedReason(),
                item.getPriority(),
                item.getAssignedTo(),
                item.getAssignedPackageMemberId(),
                item.getDueDate()
            );
        }
    }

    /** Append-only financial fact projection. */
    public record CommercialLedgerEntryDto(
        UUID id,
        UUID deliveryPackageId,
        UUID serviceEngagementId,
        UUID parentEntryId,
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
                item.getParentEntryId(),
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
