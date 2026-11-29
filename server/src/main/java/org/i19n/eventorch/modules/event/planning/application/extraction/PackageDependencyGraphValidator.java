package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.coordination.PackageDependency;
import org.i19n.eventorch.modules.event.planning.domain.enums.PackageDependencyStatus;
import org.springframework.stereotype.Component;

import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.UUID;

/**
 * Validates the package dependency graph without loading or saving data.
 *
 * The command service supplies the current edges, keeping this subsystem
 * stateless and preventing circular prerequisites from entering Coordination.
 */
@Component
public class PackageDependencyGraphValidator {

    /** Rejects a candidate edge when its successor can already reach its predecessor. */
    public void requireAcyclic(
        List<PackageDependency> dependencies,
        UUID predecessorPackageId,
        UUID successorPackageId
    ) {
        Map<UUID, Set<UUID>> outgoing = new HashMap<>();
        dependencies.stream()
            // Satisfied edges still describe sequencing and remain visible in
            // the graph. Only a waived edge stops constraining its topology.
            .filter(dependency -> dependency.getStatus() != PackageDependencyStatus.WAIVED)
            .forEach(dependency -> outgoing
                .computeIfAbsent(dependency.getPredecessorPackageId(), ignored -> new HashSet<>())
                .add(dependency.getSuccessorPackageId()));

        if (canReach(successorPackageId, predecessorPackageId, outgoing, new HashSet<>())) {
            throw new IllegalArgumentException(
                "This dependency would create a circular package prerequisite."
            );
        }
    }

    /** Walks downstream edges once per package to detect an existing path. */
    private boolean canReach(
        UUID current,
        UUID target,
        Map<UUID, Set<UUID>> outgoing,
        Set<UUID> visited
    ) {
        if (current.equals(target)) {
            return true;
        }
        if (!visited.add(current)) {
            return false;
        }
        return outgoing.getOrDefault(current, Set.of()).stream()
            .anyMatch(next -> canReach(next, target, outgoing, visited));
    }
}
