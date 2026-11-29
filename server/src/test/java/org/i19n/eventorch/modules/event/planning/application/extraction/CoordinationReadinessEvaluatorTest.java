package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.application.CoordinationCommercialQueryService;
import org.i19n.eventorch.modules.event.planning.domain.collaboration.Task;
import org.i19n.eventorch.modules.event.planning.domain.coordination.DeliveryPackage;
import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDependency;
import org.i19n.eventorch.modules.event.planning.domain.enums.DeliveryPackageStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDependencyStatus;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

/** Verifies operational blockers cannot be bypassed while baselining Coordination. */
class CoordinationReadinessEvaluatorTest {

    private final CoordinationReadinessEvaluator evaluator = new CoordinationReadinessEvaluator(null, null);

    @Test
    void blocksReadinessWhenAPackageTaskIsBlockedBeforePackageHealthIsRecalculated() {
        DeliveryPackage deliveryPackage = deliveryPackage();
        Task task = new Task();
        task.setStatus("BLOCKED");

        var result = evaluator.evaluate(workspace(packageView(deliveryPackage, List.of(task), List.of())));

        assertThat(result.ready()).isFalse();
        assertThat(readinessCheck(result, "NO_BLOCKED_PACKAGES").complete()).isFalse();
        assertThat(readinessCheck(result, "NO_BLOCKED_PACKAGES").detail())
                .contains("Venue readiness");
    }

    @Test
    void blocksReadinessWhenAnActiveBlockingDependencyTargetsAPackage() {
        DeliveryPackage deliveryPackage = deliveryPackage();
        PackageDependency dependency = new PackageDependency();
        dependency.setSuccessorPackageId(deliveryPackage.getId());
        dependency.setBlocking(true);
        dependency.setStatus(PackageDependencyStatus.ACTIVE);

        var result = evaluator.evaluate(workspace(packageView(
                deliveryPackage, List.of(), List.of(dependency))));

        assertThat(result.ready()).isFalse();
        assertThat(readinessCheck(result, "NO_BLOCKED_PACKAGES").complete()).isFalse();
    }

    @Test
    void excludesArchivedPackagesFromPackageReadinessChecks() {
        DeliveryPackage archivedPackage = deliveryPackage();
        archivedPackage.setLifecycleStatus(DeliveryPackageStatus.CANCELLED);
        Task blockedTask = new Task();
        blockedTask.setStatus("BLOCKED");

        var result = evaluator.evaluate(workspace(packageView(
                archivedPackage, List.of(blockedTask), List.of())));

        assertThat(readinessCheck(result, "PACKAGE_ACCOUNTABILITY_COMPLETE").complete()).isTrue();
        assertThat(readinessCheck(result, "PACKAGE_OUTPUTS_DEFINED").complete()).isTrue();
        assertThat(readinessCheck(result, "EXTERNAL_ENGAGEMENTS_DEFINED").complete()).isTrue();
        assertThat(readinessCheck(result, "NO_BLOCKED_PACKAGES").complete()).isTrue();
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

    private org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse.ReadinessCheck
            readinessCheck(CoordinationReadinessEvaluator.Result result, String code) {
        return result.groups().stream()
                .flatMap(group -> group.checks().stream())
                .filter(check -> code.equals(check.code()))
                .findFirst()
                .orElseThrow();
    }
}
