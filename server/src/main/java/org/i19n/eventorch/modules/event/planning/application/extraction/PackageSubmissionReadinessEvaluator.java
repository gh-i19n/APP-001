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
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageHealth;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageTeamRole;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * One submission-readiness definition shared by package responses and the
 * package lifecycle command guard.
 */
public final class PackageSubmissionReadinessEvaluator {

    private PackageSubmissionReadinessEvaluator() {}

    public static Assessment evaluate(CoordinationCommercialQueryService.PackageView view) {
        return evaluate(
            view.deliveryPackage(),
            view.packageTeam(),
            view.allocations(),
            view.serviceEngagements(),
            view.deliverables(),
            view.tasks(),
            view.decisions());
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
        List<Check> checks = new ArrayList<>();
        add(checks, "OWNER", "Assign a Package Lead", "Assign an accountable owner to this package.", "overview",
            packageTeam.stream().anyMatch(item -> item.getRole() == PackageTeamRole.ACCOUNTABLE));
        add(checks, "DELIVERY_APPROACH", "Choose how the package will be delivered", "Choose an internal, external, or hybrid delivery approach.", "overview",
            deliveryPackage.getDeliveryStrategy() != DeliveryStrategy.UNDECIDED);
        add(checks, "BUDGET_TREATMENT", "Choose how the package will be funded", "Define the package budget treatment.", "budget",
            deliveryPackage.getBudgetTreatment() != PackageBudgetTreatment.TO_BE_ESTIMATED);
        add(checks, "TARGET_DATE", "Set package preparation dates", "Set the package preparation start and target dates.", "overview",
            deliveryPackage.getTargetStartDate() != null && deliveryPackage.getTargetEndDate() != null);
        add(checks, "OUTPUT", "Define accepted deliverables", "Add at least one deliverable and give every deliverable an owner, due date, and acceptance criteria.", "outputs",
            !deliverables.isEmpty()
                && deliverables.stream().allMatch(item -> item.getOwnerPackageMemberId() != null
                    && item.getDueDate() != null
                    && item.getAcceptanceCriteria() != null
                    && !item.getAcceptanceCriteria().isBlank()));

        boolean serviceHandoffsDefined = engagements.stream().allMatch(engagement ->
            deliverables.stream().anyMatch(item -> engagement.getId().equals(item.getServiceEngagementId()))
                || (engagement.getCompletionCheck() != null && !engagement.getCompletionCheck().isBlank()));
        add(checks, "SERVICE_OUTPUTS", "Define each service handoff", "Link a deliverable to each provider service or record its completion check.", "delivery",
            serviceHandoffsDefined);

        boolean requiresService = deliveryPackage.getDeliveryStrategy() == DeliveryStrategy.EXTERNAL
            || deliveryPackage.getDeliveryStrategy() == DeliveryStrategy.HYBRID;
        boolean needsServiceCoordinator = engagements.stream()
            .anyMatch(item -> item.getCoordinatorPackageMemberId() == null);
        boolean servicesReady = (!requiresService || !engagements.isEmpty())
            && engagements.stream().allMatch(item ->
                item.getCoordinatorPackageMemberId() != null
                    && (!requiresService || item.getTargetDeliveryDate() != null));
        boolean deliveryWorkDefined = requiresService || !tasks.isEmpty();
        String providerLabel = requiresService
            ? "Assign provider services and coordinators"
            : needsServiceCoordinator ? "Assign provider service coordinators" : "Add a delivery task";
        String providerDetail = requiresService
            ? "Add a provider service, assign an internal coordinator, and set its target date."
            : needsServiceCoordinator
                ? "Assign an internal coordinator to each provider service."
                : "Add at least one task describing the work needed to deliver this package.";
        String providerTab = requiresService || needsServiceCoordinator ? "delivery" : "outputs";
        add(checks, "PROVIDER", providerLabel, providerDetail, providerTab,
            servicesReady && deliveryWorkDefined);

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

        add(checks, "TASK_PLAN", "Assign task owners and due dates", "Assign an owner and due date to every package task.", "outputs",
            tasks.stream().allMatch(item -> item.getAssignedPackageMemberId() != null && item.getDueDate() != null));
        add(checks, "BLOCKERS", "Resolve blocked package work", "Resolve or escalate blocked package work before submission.", "outputs",
            deliveryPackage.getHealth() != PackageHealth.BLOCKED
                && tasks.stream().noneMatch(item -> "BLOCKED".equals(item.getStatus())));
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
