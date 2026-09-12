package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.application.CoordinationCommercialQueryService;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDependency;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryStrategy;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageTeamRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageBudgetTreatment;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageHealth;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;

/**
 * Canonically decides whether ADR-020's package portfolio is ready to become
 * the Coordination baseline. It is stateless and receives a preloaded
 * workspace.
 */
@Component
public class CoordinationReadinessEvaluator {

    /**
     * Evaluates portfolio, accountability, commercial, provider, output, and
     * task readiness using the same checks exposed by the stage gate.
     */
    public Result evaluate(CoordinationCommercialQueryService.Workspace workspace) {
        List<PlanningDashboardSnapshotResponse.ReadinessCheck> checks = new ArrayList<>();
        List<CoordinationCommercialQueryService.PackageView> activePackages = workspace.packages().stream()
                .filter(item -> item.deliveryPackage().isActive())
                .toList();

        checks.add(check(
                "DELIVERY_PACKAGES_DEFINED",
                "Delivery packages defined",
                !activePackages.isEmpty(),
                activePackages.isEmpty()
                        ? "Decompose approved scope into at least one delivery package."
                        : activePackages.size() + " delivery package(s) defined.",
                eventRoute(workspace, "/coordination/master-plan")));
        checks.add(check(
                "PACKAGE_ACCOUNTABILITY_COMPLETE",
                "Every package has one accountable owner",
                activePackages.stream().allMatch(this::hasAccountableOwner),
                incompleteNames(activePackages, item -> !hasAccountableOwner(item),
                        "package(s) need an accountable owner"),
                eventRoute(workspace, "/coordination/master-plan")));
        checks.add(check(
                "PACKAGE_DEFINITION_COMPLETE",
                "Every package has strategy, timing, and budget treatment",
                activePackages.stream().allMatch(this::hasCompleteDefinition),
                incompleteNames(activePackages, item -> !hasCompleteDefinition(item),
                        "package(s) need strategy, target date, or budget treatment"),
                eventRoute(workspace, "/coordination/master-plan")));
        checks.add(check(
                "PACKAGE_OUTPUTS_DEFINED",
                "Every package has an accepted-output deliverable",
                activePackages.stream().allMatch(item -> !item.deliverables().isEmpty()),
                incompleteNames(activePackages, item -> item.deliverables().isEmpty(),
                        "package(s) need deliverables and acceptance criteria"),
                eventRoute(workspace, "/coordination/master-plan")));
        checks.add(check(
                "EXTERNAL_ENGAGEMENTS_DEFINED",
                "External delivery has provider engagements",
                activePackages.stream().allMatch(this::hasRequiredEngagement),
                incompleteNames(activePackages, item -> !hasRequiredEngagement(item),
                        "external or hybrid package(s) need a service engagement"),
                eventRoute(workspace, "/coordination/services")));
        checks.add(check(
                "SERVICE_COORDINATION_OWNED",
                "Every provider service has an internal coordinator",
                activePackages.stream()
                        .flatMap(item -> item.serviceEngagements().stream())
                        .allMatch(engagement -> engagement.getCoordinatorPackageMemberId() != null),
                "Every provider relationship must name the package lead or responsible coordinator who manages it.",
                eventRoute(workspace, "/coordination/services")));
        checks.add(check(
                "PACKAGE_OUTPUTS_OWNED",
                "Every deliverable has a preparation owner",
                activePackages.stream()
                        .flatMap(item -> item.deliverables().stream())
                        .allMatch(deliverable -> deliverable.getOwnerPackageMemberId() != null),
                "Every expected output must name the package member responsible for preparing it.",
                eventRoute(workspace, "/coordination/master-plan")));
        checks.add(check(
                "PACKAGE_FUNDING_DEFINED",
                "Controlled-budget packages have allocations",
                activePackages.stream().allMatch(this::hasRequiredAllocation),
                incompleteNames(activePackages, item -> !hasRequiredAllocation(item),
                        "controlled-budget package(s) need allocations"),
                eventRoute(workspace, "/budget")));
        checks.add(check(
                "COMMERCIAL_BASELINE_WITHIN_AUTHORITY",
                "Forecast remains within authorised commercial capacity",
                workspace.commercialPosition() != null
                        && workspace.commercialPosition().forecast().compareTo(
                                workspace.commercialPosition().authorised()
                                        .subtract(workspace.commercialPosition().contingency())) <= 0,
                commercialDetail(workspace),
                eventRoute(workspace, "/budget")));
        checks.add(check(
                "NO_BLOCKED_PACKAGES",
                "No package is blocked",
                activePackages.stream()
                        .noneMatch(this::isBlocked),
                incompleteNames(activePackages,
                        this::isBlocked,
                        "package(s) are blocked"),
                eventRoute(workspace, "/coordination/master-plan")));
        checks.add(check(
                "COORDINATION_TASKS_OWNED",
                "Coordination tasks have owners and due dates",
                activePackages.stream()
                        .flatMap(item -> item.tasks().stream())
                        .allMatch(task -> task.getAssignedPackageMemberId() != null && task.getDueDate() != null),
                "Every package task must identify who acts and by when.",
                eventRoute(workspace, "/my-work")));

        List<PlanningDashboardSnapshotResponse.ReadinessGroup> groups = List.of(
                new PlanningDashboardSnapshotResponse.ReadinessGroup(
                        "COORDINATION_BASELINE",
                        "Coordination baseline",
                        checks));
        boolean ready = checks.stream().allMatch(
                PlanningDashboardSnapshotResponse.ReadinessCheck::complete);
        return new Result(ready, groups);
    }

    /** Checks the single-accountable-owner package invariant. */
    private boolean hasAccountableOwner(CoordinationCommercialQueryService.PackageView item) {
        return item.packageTeam().stream()
                .filter(member -> member.getRole() == PackageTeamRole.ACCOUNTABLE)
                .count() == 1;
    }

    /** Checks the minimum package fields required for executable work. */
    private boolean hasCompleteDefinition(CoordinationCommercialQueryService.PackageView item) {
        DeliveryPackage deliveryPackage = item.deliveryPackage();
        return deliveryPackage.getDeliveryStrategy() != DeliveryStrategy.UNDECIDED
                && deliveryPackage.getBudgetTreatment() != PackageBudgetTreatment.TO_BE_ESTIMATED
                && deliveryPackage.getTargetEndDate() != null;
    }

    /** Requires provider work only for strategies that actually use providers. */
    private boolean hasRequiredEngagement(CoordinationCommercialQueryService.PackageView item) {
        DeliveryStrategy strategy = item.deliveryPackage().getDeliveryStrategy();
        return strategy != DeliveryStrategy.EXTERNAL
                && strategy != DeliveryStrategy.HYBRID
                || !item.serviceEngagements().isEmpty();
    }

    /** Requires allocations only when Eventorch controls the cash budget. */
    private boolean hasRequiredAllocation(CoordinationCommercialQueryService.PackageView item) {
        return item.deliveryPackage().getBudgetTreatment() != PackageBudgetTreatment.CONTROLLED_BUDGET
                || item.allocations().stream().anyMatch(
                        allocation -> allocation.getFundingTreatment() == PackageBudgetTreatment.CONTROLLED_BUDGET
                                && allocation.getAmount() != null
                                && allocation.getAmount().compareTo(BigDecimal.ZERO) >= 0);
    }

    /**
     * Uses the same operational blocker signals shown in the Coordination
     * workspace. A package can be blocked before its persisted health is
     * recalculated: for example, when one of its tasks is blocked or an active
     * blocking dependency points to it. Such a package must never pass the
     * baseline gate.
     */
    private boolean isBlocked(CoordinationCommercialQueryService.PackageView item) {
        if (item.deliveryPackage().getHealth() == PackageHealth.BLOCKED) {
            return true;
        }
        boolean blockedTask = item.tasks().stream()
                .map(Task::getStatus)
                .anyMatch("BLOCKED"::equals);
        boolean incomingBlockingDependency = item.dependencies().stream()
                .anyMatch(dependency -> isIncomingActiveBlocker(
                        dependency, item.deliveryPackage().getId()));
        return blockedTask || incomingBlockingDependency;
    }

    /** Matches the package-attention rule for an unsatisfied predecessor. */
    private boolean isIncomingActiveBlocker(PackageDependency dependency, java.util.UUID packageId) {
        return packageId.equals(dependency.getSuccessorPackageId())
                && dependency.isBlocking()
                && dependency.getStatus() != null
                && "ACTIVE".equals(dependency.getStatus().name());
    }

    /** Lists the packages that make one readiness check incomplete. */
    private String incompleteNames(
            List<CoordinationCommercialQueryService.PackageView> packages,
            java.util.function.Predicate<CoordinationCommercialQueryService.PackageView> predicate,
            String suffix) {
        List<String> names = packages.stream()
                .filter(predicate)
                .map(item -> item.deliveryPackage().getName())
                .toList();
        return names.isEmpty()
                ? "Complete."
                : names.size() + " " + suffix + ": " + String.join(", ", names) + ".";
    }

    /** Explains the commercial authority check using canonical projected totals. */
    private String commercialDetail(CoordinationCommercialQueryService.Workspace workspace) {
        if (workspace.commercialPosition() == null) {
            return "Initialize the Coordination commercial budget.";
        }
        var position = workspace.commercialPosition();
        return "Forecast " + position.forecast() + " against authorised "
                + position.authorised() + " with " + position.contingency() + " reserved.";
    }

    /**
     * Keeps every readiness action inside the event whose workspace was evaluated.
     */
    private String eventRoute(
            CoordinationCommercialQueryService.Workspace workspace,
            String suffix) {
        return "/events/" + workspace.eventId() + suffix;
    }

    /** Builds one blocker check in the existing lifecycle-readiness API shape. */
    private PlanningDashboardSnapshotResponse.ReadinessCheck check(
            String code,
            String label,
            boolean complete,
            String detail,
            String route) {
        return new PlanningDashboardSnapshotResponse.ReadinessCheck(
                code,
                "COORDINATION_BASELINE",
                label,
                detail,
                PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                complete,
                List.of(),
                route);
    }

    /**
     * Canonical Coordination gate result consumed by stage status and baselining.
     */
    public record Result(
            boolean ready,
            List<PlanningDashboardSnapshotResponse.ReadinessGroup> groups) {
    }
}
