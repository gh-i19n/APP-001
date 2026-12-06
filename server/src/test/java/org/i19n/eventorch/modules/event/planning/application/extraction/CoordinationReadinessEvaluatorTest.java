package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.application.CoordinationCommercialQueryService;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDependency;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDependencyStatus;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.planning.infrastructure.repository.RiskItemRepository;
import org.junit.jupiter.api.Test;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.mock;

/**
 * Verifies ADR-013: Coordination readiness checks planning completeness, not
 * delivery progress. A reported delivery block (a blocked task or an active
 * blocking dependency) must not fail plan approval; it is surfaced to the
 * Package Lead and Lead Planner elsewhere, and in Control after the baseline.
 */
class CoordinationReadinessEvaluatorTest {

    // The evaluator also reads the event's risk register. These mocks find no plan,
    // so the risk checks see an empty register and the package checks are isolated.
    private final CoordinationReadinessEvaluator evaluator = new CoordinationReadinessEvaluator(
            mock(CorporateEventPlanRepository.class), mock(RiskItemRepository.class));

    @Test
    void aBlockedTaskDoesNotFailPlanReadiness() {
        DeliveryPackage deliveryPackage = deliveryPackage();
        Task blockedTask = new Task();
        blockedTask.setStatus("BLOCKED");
        // The same task, still in progress: identical planning facts (owner,
        // dates), so any difference in the outcome could only come from the block.
        Task openTask = new Task();
        openTask.setStatus("IN_PROGRESS");

        var blocked = evaluator.evaluate(workspace(packageView(deliveryPackage, List.of(blockedTask), List.of())));
        var unblocked = evaluator.evaluate(workspace(packageView(deliveryPackage, List.of(openTask), List.of())));

        // Both pass and fail exactly the same planning checks: the reported
        // block itself does not fail readiness.
        assertThat(checkOutcomes(blocked)).isEqualTo(checkOutcomes(unblocked));
        assertThat(blocked.ready()).isEqualTo(unblocked.ready());
        assertThat(checkCodes(blocked)).doesNotContain("NO_BLOCKED_PACKAGES");
    }

    @Test
    void anActiveBlockingDependencyDoesNotFailPlanReadiness() {
        DeliveryPackage deliveryPackage = deliveryPackage();
        PackageDependency dependency = new PackageDependency();
        dependency.setSuccessorPackageId(deliveryPackage.getId());
        dependency.setBlocking(true);
        dependency.setStatus(PackageDependencyStatus.ACTIVE);

        var withDependency = evaluator.evaluate(workspace(packageView(
                deliveryPackage, List.of(), List.of(dependency))));
        var withoutDependency = evaluator.evaluate(workspace(packageView(
                deliveryPackage, List.of(), List.of())));

        // An active dependency records a planned prerequisite, not a missed
        // handoff, so it must not change any planning check.
        assertThat(checkOutcomes(withDependency)).isEqualTo(checkOutcomes(withoutDependency));
        assertThat(withDependency.ready()).isEqualTo(withoutDependency.ready());
        assertThat(checkCodes(withDependency)).doesNotContain("NO_BLOCKED_PACKAGES");
    }

    @Test
    void archivedPackagesStayExcludedFromPackageReadinessChecks() {
        DeliveryPackage archivedPackage = deliveryPackage();
        archivedPackage.setLifecycleStatus(DeliveryPackageStatus.CANCELLED);
        Task blockedTask = new Task();
        blockedTask.setStatus("BLOCKED");

        var result = evaluator.evaluate(workspace(packageView(
                archivedPackage, List.of(blockedTask), List.of())));

        assertThat(readinessCheck(result, "PACKAGE_ACCOUNTABILITY_COMPLETE").complete()).isTrue();
        assertThat(readinessCheck(result, "PACKAGE_OUTPUTS_DEFINED").complete()).isTrue();
        assertThat(readinessCheck(result, "EXTERNAL_ENGAGEMENTS_DEFINED").complete()).isTrue();
        // Neither the archived package nor its blocked task is named by any check.
        assertThat(allChecks(result))
                .noneMatch(check -> check.detail() != null && check.detail().contains("Venue readiness"));
    }

    private DeliveryPackage deliveryPackage() {
        DeliveryPackage deliveryPackage = new DeliveryPackage();
        deliveryPackage.setId(UUID.randomUUID());
        deliveryPackage.setName("Venue readiness");
        return deliveryPackage;
    }

    private CoordinationCommercialQueryService.Workspace workspace(
            CoordinationCommercialQueryService.PackageView packageView) {
        return new CoordinationCommercialQueryService.Workspace(
                UUID.randomUUID(), null, null, null, null, null, List.of(),
                List.of(packageView), List.of());
    }

    private CoordinationCommercialQueryService.PackageView packageView(
            DeliveryPackage deliveryPackage,
            List<Task> tasks,
            List<PackageDependency> dependencies) {
        return new CoordinationCommercialQueryService.PackageView(
                deliveryPackage, List.of(), List.of(), List.of(), List.of(), tasks,
                List.of(), dependencies, null, false, false);
    }

    private List<org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse.ReadinessCheck>
            allChecks(CoordinationReadinessEvaluator.Result result) {
        return result.groups().stream()
                .flatMap(group -> group.checks().stream())
                .toList();
    }

    /** Each check code mapped to whether it passed, for comparing two evaluations. */
    private Map<String, Boolean> checkOutcomes(CoordinationReadinessEvaluator.Result result) {
        Map<String, Boolean> outcomes = new LinkedHashMap<>();
        allChecks(result).forEach(check -> outcomes.put(check.code(), check.complete()));
        return outcomes;
    }

    private List<String> checkCodes(CoordinationReadinessEvaluator.Result result) {
        return allChecks(result).stream().map(check -> check.code()).toList();
    }

    private org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse.ReadinessCheck
            readinessCheck(CoordinationReadinessEvaluator.Result result, String code) {
        return result.groups().stream()
                .flatMap(group -> group.checks().stream())
                .filter(check -> code.equals(check.code()))
                .findFirst()
                .orElseThrow();
    }
}
