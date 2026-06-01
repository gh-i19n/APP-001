package org.i19n.eventorch.modules.event.application.extraction;

import org.i19n.eventorch.modules.event.domain.planning.DependencyEdge;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class DependencyGraphValidationTest {

    private final PlanningDashboardSnapshotService service =
        new PlanningDashboardSnapshotService(
            null, null, null, null, null, null, null, null, null, null, null);

    @Test
    void acceptsEmptyGraph() {
        var result = service.validateDependencyGraph(List.of());
        assertThat(result.valid()).isTrue();
        assertThat(result.issues()).isEmpty();
    }

    @Test
    void acceptsSingleLinearChain() {
        var edges = List.of(
            edge("A", "B"),
            edge("B", "C"),
            edge("C", "D")
        );
        var result = service.validateDependencyGraph(edges);
        assertThat(result.valid()).isTrue();
    }

    @Test
    void acceptsDiamondGraph() {
        var edges = List.of(
            edge("A", "B"),
            edge("A", "C"),
            edge("B", "D"),
            edge("C", "D")
        );
        var result = service.validateDependencyGraph(edges);
        assertThat(result.valid()).isTrue();
    }

    @Test
    void rejectsSimpleCycle() {
        var edges = List.of(
            edge("A", "B"),
            edge("B", "C"),
            edge("C", "A")
        );
        var result = service.validateDependencyGraph(edges);
        assertThat(result.valid()).isFalse();
        assertThat(result.issues()).anyMatch(issue -> issue.contains("cycle"));
    }

    @Test
    void rejectsSelfLoop() {
        var edges = List.of(
            edge("A", "A")
        );
        var result = service.validateDependencyGraph(edges);
        assertThat(result.valid()).isFalse();
    }

    @Test
    void handlesDisconnectedSubgraphs() {
        var edges = List.of(
            edge("A", "B"),
            edge("C", "D")
        );
        var result = service.validateDependencyGraph(edges);
        assertThat(result.valid()).isTrue();
    }

    @Test
    void rejectsEdgesWithNullNodes() {
        var edge = new DependencyEdge();
        edge.setFromNode(null);
        edge.setToNode("B");
        var result = service.validateDependencyGraph(List.of(edge));
        assertThat(result.valid()).isFalse();
        assertThat(result.issues()).anyMatch(issue -> issue.contains("source and target nodes"));
    }

    @Test
    void rejectsComplexCycle() {
        var edges = List.of(
            edge("A", "B"),
            edge("B", "C"),
            edge("C", "D"),
            edge("D", "E"),
            edge("E", "B")
        );
        var result = service.validateDependencyGraph(edges);
        assertThat(result.valid()).isFalse();
        assertThat(result.issues()).anyMatch(issue -> issue.contains("cycle"));
    }

    @Test
    void acceptsGraphWithMultipleRoots() {
        var edges = List.of(
            edge("A", "C"),
            edge("B", "C"),
            edge("C", "D")
        );
        var result = service.validateDependencyGraph(edges);
        assertThat(result.valid()).isTrue();
    }

    private static DependencyEdge edge(String from, String to) {
        var edge = new DependencyEdge();
        edge.setFromNode(from);
        edge.setToNode(to);
        return edge;
    }
}
