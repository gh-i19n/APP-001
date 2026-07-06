package org.i19n.eventorch.modules.event.planning.application.extraction;

import org.i19n.eventorch.modules.event.planning.domain.planning.DependencyEdge;
import org.springframework.stereotype.Component;

import java.util.ArrayDeque;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

@Component
public class DependencyGraphValidator {

    public record GraphValidation(boolean valid, List<String> issues) {}

    public GraphValidation validate(List<DependencyEdge> dependencies) {
        List<String> issues = new ArrayList<>();
        Map<String, List<String>> adjacency = new HashMap<>();
        Set<String> nodes = new HashSet<>();

        for (DependencyEdge edge : dependencies) {
            if (edge.getFromNode() == null || edge.getFromNode().isBlank()
                || edge.getToNode() == null || edge.getToNode().isBlank()) {
                issues.add("Dependency edges must include both source and target nodes.");
                continue;
            }
            adjacency.computeIfAbsent(edge.getFromNode(), ignored -> new ArrayList<>()).add(edge.getToNode());
            nodes.add(edge.getFromNode());
            nodes.add(edge.getToNode());
        }

        Set<String> visiting = new HashSet<>();
        Set<String> visited = new HashSet<>();
        ArrayDeque<String> path = new ArrayDeque<>();
        for (String node : nodes) {
            if (detectCycle(node, adjacency, visiting, visited, path)) {
                issues.add("Dependency graph contains a cycle involving " + String.join(" -> ", path) + ".");
                break;
            }
        }
        return new GraphValidation(issues.isEmpty(), List.copyOf(issues));
    }

    private boolean detectCycle(
        String node,
        Map<String, List<String>> adjacency,
        Set<String> visiting,
        Set<String> visited,
        ArrayDeque<String> path
    ) {
        if (visited.contains(node)) return false;
        if (visiting.contains(node)) {
            path.addLast(node);
            return true;
        }
        visiting.add(node);
        path.addLast(node);
        for (String next : adjacency.getOrDefault(node, List.of())) {
            if (detectCycle(next, adjacency, visiting, visited, path)) return true;
        }
        visiting.remove(node);
        visited.add(node);
        path.removeLast();
        return false;
    }
}
