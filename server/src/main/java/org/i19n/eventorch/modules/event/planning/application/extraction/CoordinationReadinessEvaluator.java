package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.application.CoordinationCommercialQueryService;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryStrategy;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageTeamRole;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageBudgetTreatment;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageHealth;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.List;
import java.util.function.Predicate;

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
                .filter(item -> item.deliveryPackage().isActive()
                        && item.deliveryPackage().getLifecycleStatus() != DeliveryPackageStatus.CANCELLED)
                .toList();
        List<CoordinationCommercialQueryService.PackageView> missingOwner = matching(
                activePackages, item -> !hasAccountableOwner(item));
        List<CoordinationCommercialQueryService.PackageView> incompleteDefinition = matching(
                activePackages, item -> !hasCompleteDefinition(item));
        List<CoordinationCommercialQueryService.PackageView> incompleteOutputs = matching(
                activePackages, item -> item.deliverables().isEmpty()
                        || item.deliverables().stream().anyMatch(output ->
                            output.getAcceptanceCriteria() == null
                                || output.getAcceptanceCriteria().isBlank()));
        List<CoordinationCommercialQueryService.PackageView> undatedOutputs = matching(
                activePackages, item -> item.deliverables().stream()
                        .anyMatch(output -> output.getDueDate() == null));
        List<CoordinationCommercialQueryService.PackageView> missingEngagement = matching(
                activePackages, item -> !hasRequiredEngagement(item));
        List<CoordinationCommercialQueryService.PackageView> unownedServices = matching(
                activePackages, item -> item.serviceEngagements().stream()
                        .anyMatch(service -> service.getCoordinatorPackageMemberId() == null));
        List<CoordinationCommercialQueryService.PackageView> undatedServices = matching(
                activePackages, item -> item.serviceEngagements().stream()
                        .anyMatch(service -> service.getTargetDeliveryDate() == null));
        List<CoordinationCommercialQueryService.PackageView> unownedOutputs = matching(
                activePackages, item -> item.deliverables().stream()
                        .anyMatch(output -> output.getOwnerPackageMemberId() == null));
        List<CoordinationCommercialQueryService.PackageView> unresolvedDecisions = matching(
                activePackages, item -> item.decisions().stream()
                        .anyMatch(decision -> "OPEN".equals(decision.getStatus().name())));
        List<CoordinationCommercialQueryService.PackageView> blockedPackages = matching(
                activePackages, this::isBlocked);
        List<CoordinationCommercialQueryService.PackageView> incompleteTasks = matching(
                activePackages, item -> item.tasks().stream()
                        .anyMatch(task -> task.getAssignedPackageMemberId() == null
                                || task.getDueDate() == null));
        List<CoordinationCommercialQueryService.PackageView> draftPackages = matching(
                activePackages,
                item -> item.deliveryPackage().getLifecycleStatus()
                        == DeliveryPackageStatus.DRAFT);
        List<CoordinationCommercialQueryService.PackageView> submittedPackages = matching(
                activePackages,
                item -> item.deliveryPackage().getLifecycleStatus()
                        == DeliveryPackageStatus.PLANNED);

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
                missingOwner.isEmpty(),
                incompleteNames(missingOwner, item -> true,
                        "package(s) need an accountable owner"),
                packageRoute(workspace, missingOwner, "delivery"),
                packageReferences(missingOwner)));
        checks.add(check(
                "PACKAGE_DEFINITION_COMPLETE",
                "Every package has strategy, timing, and budget treatment",
                incompleteDefinition.isEmpty(),
                incompleteNames(incompleteDefinition, item -> true,
                        "package(s) need strategy, target date, or budget treatment"),
                packageRoute(workspace, incompleteDefinition, "overview"),
                packageReferences(incompleteDefinition)));
        checks.add(check(
                "PACKAGE_OUTPUTS_DEFINED",
                "Every package has an accepted-output deliverable",
                incompleteOutputs.isEmpty(),
                incompleteNames(incompleteOutputs, item -> true,
                        "package(s) need an output with clear acceptance criteria"),
                packageRoute(workspace, incompleteOutputs, "outputs"),
                packageReferences(incompleteOutputs)));
        checks.add(check(
                "PACKAGE_OUTPUT_DATES_DEFINED",
                "Every deliverable has a required date",
                undatedOutputs.isEmpty(),
                incompleteNames(undatedOutputs, item -> true,
                        "package(s) have outputs without due dates"),
                packageRoute(workspace, undatedOutputs, "outputs"),
                packageReferences(undatedOutputs)));
        checks.add(check(
                "EXTERNAL_ENGAGEMENTS_DEFINED",
                "External delivery has provider engagements",
                missingEngagement.isEmpty(),
                incompleteNames(missingEngagement, item -> true,
                        "external or hybrid package(s) need a service engagement"),
                packageRoute(workspace, missingEngagement, "delivery"),
                packageReferences(missingEngagement)));
        checks.add(check(
                "SERVICE_COORDINATION_OWNED",
                "Every provider service has an internal coordinator",
                unownedServices.isEmpty(),
                incompleteNames(unownedServices, item -> true,
                        "package(s) have provider services without a coordinator"),
                packageRoute(workspace, unownedServices, "delivery"),
                packageReferences(unownedServices)));
        checks.add(check(
                "SERVICE_DATES_DEFINED",
                "Every provider service has a target date",
                undatedServices.isEmpty(),
                incompleteNames(undatedServices, item -> true,
                        "package(s) have provider services without target dates"),
                packageRoute(workspace, undatedServices, "delivery"),
                packageReferences(undatedServices)));
        var missingFunding = matching(activePackages, item -> !hasRequiredAllocation(item));
        checks.add(check("PACKAGE_COST_PLAN_FUNDED", "Agree the package budget",
                missingFunding.isEmpty(), incompleteNames(missingFunding, item -> true,
                    "package(s) need an agreed spending limit"),
                packageRoute(workspace, missingFunding, "budget"), packageReferences(missingFunding)));
        var missingEstimates = matching(activePackages, item -> item.serviceEngagements().stream()
                .anyMatch(service -> service.getEstimatedAmount() == null || (service.getEstimatedAmount().signum() <= 0
                    && (item.deliveryPackage().getBudgetTreatment() == PackageBudgetTreatment.CONTROLLED_BUDGET
                        || item.deliveryPackage().getBudgetTreatment() == PackageBudgetTreatment.CLIENT_DIRECT))));
        checks.add(check("SERVICE_COSTS_ESTIMATED", "Estimate every supplier requirement",
                missingEstimates.isEmpty(), incompleteNames(missingEstimates, item -> true,
                    "package(s) have services with unknown costs"),
                packageRoute(workspace, missingEstimates, "delivery"), packageReferences(missingEstimates)));
        checks.add(check(
                "PACKAGE_OUTPUTS_OWNED",
                "Every deliverable has a preparation owner",
                unownedOutputs.isEmpty(),
                incompleteNames(unownedOutputs, item -> true,
                        "package(s) have outputs without a preparation owner"),
                packageRoute(workspace, unownedOutputs, "outputs"),
                packageReferences(unownedOutputs)));
        checks.add(check(
                "CRITICAL_DECISIONS_RESOLVED",
                "Planning decisions are resolved",
                unresolvedDecisions.isEmpty(),
                incompleteNames(unresolvedDecisions, item -> true,
                        "package(s) still have open planning decisions"),
                packageRoute(workspace, unresolvedDecisions, "decisions"),
                packageReferences(unresolvedDecisions)));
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
                blockedPackages.isEmpty(),
                incompleteNames(blockedPackages,
                        item -> true,
                        "package(s) are blocked"),
                packageRoute(workspace, blockedPackages, "outputs"),
                packageReferences(blockedPackages)));
        checks.add(check(
                "COORDINATION_TASKS_OWNED",
                "Coordination tasks have owners and due dates",
                incompleteTasks.isEmpty(),
                incompleteNames(incompleteTasks, item -> true,
                        "package(s) have tasks without an owner or due date"),
                packageRoute(workspace, incompleteTasks, "outputs"),
                packageReferences(incompleteTasks)));

        checks.add(check(
                "PACKAGE_SUBMISSIONS_COMPLETE",
                "Every draft package has been submitted",
                draftPackages.isEmpty(),
                incompleteNames(draftPackages, item -> true,
                        "draft package(s) still need Package Lead preparation and submission"),
                packageRoute(workspace, draftPackages, "overview"),
                packageReferences(draftPackages)));
        checks.add(check(
                "PACKAGE_REVIEWS_COMPLETE",
                "Every submitted package has been reviewed",
                submittedPackages.isEmpty(),
                incompleteNames(submittedPackages, item -> true,
                        "submitted package(s) are waiting for Lead Planner review"),
                packageRoute(workspace, submittedPackages, "overview"),
                packageReferences(submittedPackages)));

        List<PlanningDashboardSnapshotResponse.ReadinessGroup> groups = List.of(
                group("PACKAGE_FOUNDATION", "1. Define packages",
                        checks, "DELIVERY_PACKAGES_DEFINED", "PACKAGE_ACCOUNTABILITY_COMPLETE",
                        "PACKAGE_DEFINITION_COMPLETE", "PACKAGE_OUTPUTS_DEFINED",
                        "PACKAGE_OUTPUT_DATES_DEFINED", "PACKAGE_OUTPUTS_OWNED"),
                group("DELIVERY_PLAN", "2. Organise the work",
                        checks, "EXTERNAL_ENGAGEMENTS_DEFINED", "SERVICE_COORDINATION_OWNED",
                        "SERVICE_DATES_DEFINED", "COORDINATION_TASKS_OWNED"),
                group("COMMERCIAL_PLAN", "3. Plan costs and funding",
                        checks, "PACKAGE_COST_PLAN_FUNDED", "SERVICE_COSTS_ESTIMATED",
                        "COMMERCIAL_BASELINE_WITHIN_AUTHORITY"),
                group("PLAN_ASSURANCE", "4. Resolve planning risks",
                        checks, "CRITICAL_DECISIONS_RESOLVED",
                        "NO_BLOCKED_PACKAGES"),
                group("DELIVERY_REVIEW", "5. Review and approve",
                        checks, "PACKAGE_SUBMISSIONS_COMPLETE",
                        "PACKAGE_REVIEWS_COMPLETE"));
        boolean ready = checks.stream().allMatch(
                PlanningDashboardSnapshotResponse.ReadinessCheck::complete);
        return new Result(ready, groups);
    }

    /** Groups canonical checks in the order a planner performs the work. */
    private PlanningDashboardSnapshotResponse.ReadinessGroup group(
            String code,
            String label,
            List<PlanningDashboardSnapshotResponse.ReadinessCheck> checks,
            String... checkCodes) {
        List<String> orderedCodes = List.of(checkCodes);
        List<PlanningDashboardSnapshotResponse.ReadinessCheck> groupChecks = orderedCodes.stream()
                .flatMap(checkCode -> checks.stream()
                        .filter(check -> checkCode.equals(check.code())))
                .toList();
        return new PlanningDashboardSnapshotResponse.ReadinessGroup(code, label, groupChecks);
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
                && deliveryPackage.getTargetStartDate() != null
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
        if (item.deliveryPackage().getBudgetTreatment() != PackageBudgetTreatment.CONTROLLED_BUDGET) return true;
        BigDecimal allocated = item.allocations().stream()
                .filter(allocation -> allocation.getFundingTreatment() == PackageBudgetTreatment.CONTROLLED_BUDGET)
                .map(allocation -> allocation.getAmount() == null ? BigDecimal.ZERO : allocation.getAmount())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal estimated = item.serviceEngagements().stream()
                .map(service -> service.getEstimatedAmount() == null ? BigDecimal.ZERO : service.getEstimatedAmount())
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return allocated.signum() > 0 && allocated.compareTo(estimated) >= 0;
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
        boolean blockedDependency = item.dependencies().stream()
                .anyMatch(dependency -> dependency.isBlocking()
                        && dependency.getStatus() == org.i19n.eventorch.modules.event.planning.domain.enums.PackageDependencyStatus.ACTIVE
                        && item.deliveryPackage().getId().equals(dependency.getSuccessorPackageId()));
        return blockedTask || blockedDependency;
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
        return "/events/" + workspace.eventSlug() + suffix;
    }

    private List<CoordinationCommercialQueryService.PackageView> matching(
            List<CoordinationCommercialQueryService.PackageView> packages,
            Predicate<CoordinationCommercialQueryService.PackageView> predicate) {
        return packages.stream().filter(predicate).toList();
    }

    private String packageRoute(
            CoordinationCommercialQueryService.Workspace workspace,
            List<CoordinationCommercialQueryService.PackageView> packages,
            String tab) {
        if (packages.isEmpty()) return eventRoute(workspace, "/coordination/master-plan");
        return eventRoute(workspace, "/coordination/packages/"
                + packages.getFirst().deliveryPackage().getId() + "?tab=" + tab);
    }

    private List<PlanningDashboardSnapshotResponse.ReadinessReference> packageReferences(
            List<CoordinationCommercialQueryService.PackageView> packages) {
        return packages.stream()
                .map(item -> new PlanningDashboardSnapshotResponse.ReadinessReference(
                        "DELIVERY_PACKAGE",
                        item.deliveryPackage().getId(),
                        item.deliveryPackage().getName()))
                .toList();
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

    private PlanningDashboardSnapshotResponse.ReadinessCheck check(
            String code,
            String label,
            boolean complete,
            String detail,
            String route,
            List<PlanningDashboardSnapshotResponse.ReadinessReference> references) {
        return new PlanningDashboardSnapshotResponse.ReadinessCheck(
                code,
                "COORDINATION_BASELINE",
                label,
                detail,
                PlanningDashboardSnapshotResponse.ReadinessSeverity.BLOCKER,
                complete,
                references,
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
