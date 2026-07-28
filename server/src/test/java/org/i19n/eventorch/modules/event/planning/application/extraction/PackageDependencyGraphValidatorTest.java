package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDependency;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDependencyStatus;
import org.junit.jupiter.api.Test;

import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThatCode;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

/** Proves that package sequencing remains a directed acyclic graph. */
class PackageDependencyGraphValidatorTest {

    private final PackageDependencyGraphValidator validator =
        new PackageDependencyGraphValidator();

    /** A satisfied edge remains structural and must still prevent a reverse edge. */
    @Test
    void rejectsCycleThroughSatisfiedDependency() {
        UUID packageA = UUID.randomUUID();
        UUID packageB = UUID.randomUUID();

        assertThatThrownBy(() -> validator.requireAcyclic(
            List.of(dependency(packageA, packageB, PackageDependencyStatus.SATISFIED)),
            packageB,
            packageA
        ))
            .isInstanceOf(IllegalArgumentException.class)
            .hasMessageContaining("circular");
    }

    /** A waived edge is history, so it no longer constrains future sequencing. */
    @Test
    void ignoresWaivedDependencyWhenCheckingCandidate() {
        UUID packageA = UUID.randomUUID();
        UUID packageB = UUID.randomUUID();

        assertThatCode(() -> validator.requireAcyclic(
            List.of(dependency(packageA, packageB, PackageDependencyStatus.WAIVED)),
            packageB,
            packageA
        )).doesNotThrowAnyException();
    }

    /** Builds the smallest domain edge required to exercise graph validation. */
    private PackageDependency dependency(
        UUID predecessor,
        UUID successor,
        PackageDependencyStatus status
    ) {
        PackageDependency dependency = new PackageDependency();
        dependency.setPredecessorPackageId(predecessor);
        dependency.setSuccessorPackageId(successor);
        dependency.setStatus(status);
        return dependency;
    }
}
