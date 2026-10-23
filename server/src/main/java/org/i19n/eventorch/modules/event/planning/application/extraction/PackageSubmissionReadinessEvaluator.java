package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.application.CoordinationCommercialQueryService;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageAllocation;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDecision;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDeliverable;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageTeamMember;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ServiceEngagement;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryStrategy;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageBudgetTreatment;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDecisionStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageTeamRole;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;

/**
 * One submission-readiness definition shared by package responses and the
 * package lifecycle command guard.
 */
public final class PackageSubmissionReadinessEvaluator {

    private PackageSubmissionReadinessEvaluator() {}

    public static Assessment evaluate(CoordinationCommercialQueryService.PackageView view) {
        return evaluate(view, null);
    }

    public static Assessment evaluate(
        CoordinationCommercialQueryService.PackageView view,
        LocalDate eventStart
    ) {
        return evaluate(
            view.deliveryPackage(),
            view.packageTeam(),
            view.allocations(),
            view.serviceEngagements(),
            view.deliverables(),
            view.tasks(),
            view.decisions(),
            eventStart);
    }

    public static Assessment evaluate(
        DeliveryPackage deliveryPackage,
        List<PackageTeamMember> packageTeam,
        List<PackageAllocation> allocations,
        List<ServiceEngagement> engagements,
        List<PackageDeliverable> deliverables,
        List<Task> tasks,
        List<PackageDecision> decisions
    ) {
        return evaluate(
            deliveryPackage, packageTeam, allocations, engagements, deliverables,
            tasks, decisions, null);
    }

    public static Assessment evaluate(
        DeliveryPackage deliveryPackage,
        List<PackageTeamMember> packageTeam,
        List<PackageAllocation> allocations,
        List<ServiceEngagement> engagements,
        List<PackageDeliverable> deliverables,
        List<Task> tasks,
        List<PackageDecision> decisions,
        LocalDate eventStart
    ) {
        List<Check> checks = new ArrayList<>();
        add(checks, "OWNER", "Assign a Package Lead", "Assign an accountable owner to this package.", "overview",
            packageTeam.stream().anyMatch(item -> item.getRole() == PackageTeamRole.ACCOUNTABLE));
        add(checks, "DELIVERY_APPROACH", "Choose how the package will be delivered", "Choose an internal, external, or hybrid delivery approach.", "overview",
            deliveryPackage.getDeliveryStrategy() != DeliveryStrategy.UNDECIDED);
        add(checks, "BUDGET_TREATMENT", "Choose how the package will be funded", "Define the package budget treatment.", "budget",
            deliveryPackage.getBudgetTreatment() != PackageBudgetTreatment.TO_BE_ESTIMATED);
        boolean readinessWindowReady = deliveryPackage.getTargetStartDate() != null
            && deliveryPackage.getTargetEndDate() != null
            && !deliveryPackage.getTargetEndDate().isBefore(deliveryPackage.getTargetStartDate())
            && eventStart != null
            && deliveryPackage.getTargetEndDate().isBefore(eventStart);
        add(checks, "TARGET_DATE", "Set the package readiness window",
            "Set the package preparation start and final ready-by date before the event. Each service can have its own date inside this window.", "overview",
            readinessWindowReady);
        add(checks, "OUTPUT", "Define accepted readiness outputs", "Add at least one output and give every output an owner, a due date inside the package preparation window, and acceptance criteria.", "outputs",
            !deliverables.isEmpty()
                && deliverables.stream().allMatch(item -> item.getOwnerPackageMemberId() != null
                    && item.getDueDate() != null
                    && deliveryPackage.getTargetStartDate() != null
                    && deliveryPackage.getTargetEndDate() != null
                    && !item.getDueDate().isBefore(deliveryPackage.getTargetStartDate())
                    && !item.getDueDate().isAfter(deliveryPackage.getTargetEndDate())
                    && item.getAcceptanceCriteria() != null
                    && !item.getAcceptanceCriteria().isBlank()));

        boolean serviceHandoffsDefined = engagements.stream().allMatch(engagement ->
            deliverables.stream().anyMatch(item -> engagement.getId().equals(item.getServiceEngagementId()))
                || (engagement.getCompletionCheck() != null && !engagement.getCompletionCheck().isBlank()));
        add(checks, "SERVICE_OUTPUTS", "Define each service handoff", "Link a deliverable to each provider service or record its completion check.", "delivery",
            serviceHandoffsDefined);

        boolean serviceCommitmentsReady = engagements.stream().allMatch(item ->
            PackageConditionEvaluator.hasConfirmedArrangement(item.getLifecycleStatus()));
        add(checks, "SERVICE_COMMITMENT", "Confirm provider terms",
            "Confirm the supplier or provider arrangement and agreed terms for every required service before submitting this package.", "delivery",
            serviceCommitmentsReady);

        boolean requiresService = deliveryPackage.getDeliveryStrategy() == DeliveryStrategy.EXTERNAL
            || deliveryPackage.getDeliveryStrategy() == DeliveryStrategy.HYBRID;
        boolean needsServiceCoordinator = engagements.stream()
            .anyMatch(item -> item.getCoordinatorPackageMemberId() == null);
        boolean servicesReady = (!requiresService || !engagements.isEmpty())
            && engagements.stream().allMatch(item -> {
                LocalDate serviceReadyBy = item.getTargetDeliveryDate();
                return item.getCoordinatorPackageMemberId() != null
                    && serviceReadyBy != null
                    && deliveryPackage.getTargetStartDate() != null
                    && deliveryPackage.getTargetEndDate() != null
                    && !serviceReadyBy.isBefore(deliveryPackage.getTargetStartDate())
                    && !serviceReadyBy.isAfter(deliveryPackage.getTargetEndDate());
            });
        boolean deliveryWorkDefined = requiresService || !tasks.isEmpty();
        String providerLabel = requiresService
            ? "Set service readiness dates and coordinators"
            : needsServiceCoordinator ? "Assign provider service coordinators" : "Add a delivery task";
        String providerDetail = requiresService
            ? "Set each service's own ready-by date inside the package window and assign its internal coordinator."
            : needsServiceCoordinator
                ? "Assign an internal coordinator to each provider service."
                : "Add at least one task describing the work needed to deliver this package.";
        String providerTab = requiresService || needsServiceCoordinator ? "delivery" : "outputs";
        add(checks, "PROVIDER", providerLabel, providerDetail, providerTab,
            servicesReady && deliveryWorkDefined);
        add(checks, "SERVICE_COVERAGE", "Set event coverage for each service",
            "Choose when each provider service supports the event. Package coverage is derived from these service phases.", "delivery",
            engagements.stream().allMatch(item -> item.getScheduleWindow() != null));

        boolean estimatesReady = engagements.stream().allMatch(item ->
            item.getEstimatedAmount() != null
                && (item.getEstimatedAmount().signum() > 0
                    || (deliveryPackage.getBudgetTreatment() != PackageBudgetTreatment.CONTROLLED_BUDGET
                        && deliveryPackage.getBudgetTreatment() != PackageBudgetTreatment.CLIENT_DIRECT)));
        boolean allocationReady = true;
        if (deliveryPackage.getBudgetTreatment() == PackageBudgetTreatment.CONTROLLED_BUDGET) {
            BigDecimal allocated = allocations.stream()
                .filter(item -> item.getFundingTreatment() == PackageBudgetTreatment.CONTROLLED_BUDGET)
                .map(item -> item.getAmount() == null ? BigDecimal.ZERO : item.getAmount())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
            BigDecimal estimated = engagements.stream()
                .map(item -> item.getEstimatedAmount() == null ? BigDecimal.ZERO : item.getEstimatedAmount())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
            allocationReady = allocated.signum() > 0 && allocated.compareTo(estimated) >= 0;
        }
        add(checks, "ALLOCATION", "Cover service costs with the package budget", "Set aside a package budget that covers the estimated provider services.", "budget",
            allocationReady);

        add(checks, "COST_ESTIMATES", "Estimate provider service costs", "Estimate each provider service before submitting the package plan.", "delivery",
            estimatesReady);

        add(checks, "TASK_PLAN", "Assign preparation task owners and due dates",
            "Assign an owner and a due date inside the package preparation window to every task.", "outputs",
            tasks.stream().allMatch(item -> item.getAssignedPackageMemberId() != null
                && item.getDueDate() != null
                && deliveryPackage.getTargetStartDate() != null
                && deliveryPackage.getTargetEndDate() != null
                && !item.getDueDate().isBefore(deliveryPackage.getTargetStartDate())
                && !item.getDueDate().isAfter(deliveryPackage.getTargetEndDate())));
        add(checks, "DECISION_DATES", "Keep decision deadlines inside the package window",
            "Set every package decision deadline inside the package readiness window and before the event.", "decisions",
            decisions.stream().allMatch(item -> item.getDueDate() != null
                && deliveryPackage.getTargetStartDate() != null
                && deliveryPackage.getTargetEndDate() != null
                && !item.getDueDate().isBefore(deliveryPackage.getTargetStartDate())
                && !item.getDueDate().isAfter(deliveryPackage.getTargetEndDate())
                && eventStart != null
                && item.getDueDate().isBefore(eventStart)));
        add(checks, "DECISIONS", "Resolve package decisions", "Resolve or waive open package decisions before submission.", "decisions",
            decisions.stream().noneMatch(item -> item.getStatus() == PackageDecisionStatus.OPEN));

        return new Assessment(checks);
    }

    private static void add(
        List<Check> checks,
        String code,
        String label,
        String detail,
        String tab,
        boolean complete
    ) {
        checks.add(new Check(code, label, detail, tab, complete));
    }

    public record Check(String code, String label, String detail, String tab, boolean complete) {}

    public record Assessment(List<Check> checks) {
        public Assessment {
            checks = List.copyOf(checks);
        }

        public boolean readyToSubmit() {
            return checks.stream().allMatch(Check::complete);
        }

        public Check firstBlocker() {
            return checks.stream().filter(check -> !check.complete()).findFirst().orElse(null);
        }
    }
}
