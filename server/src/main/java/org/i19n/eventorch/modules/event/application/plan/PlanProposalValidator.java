package org.i19n.eventorch.modules.event.application.plan;

import org.i19n.eventorch.modules.event.application.plan.model.PlanProposal;
import org.i19n.eventorch.modules.event.application.plan.model.ProposedDependency;
import org.i19n.eventorch.modules.event.application.plan.model.ProposedService;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Set;

@Component
public class PlanProposalValidator {

    public List<String> validate(PlanProposal proposal) {
        List<String> errors = new ArrayList<>();
        validateServices(proposal.services(), errors);
        validateDependencies(proposal.services(), proposal.dependencies(), errors);
        validateBudget(proposal.services(), errors);
        return List.copyOf(errors);
    }

    private void validateServices(List<ProposedService> services, List<String> errors) {
        if (services.isEmpty()) {
            errors.add("At least one service is required");
            return;
        }
        Set<String> names = new HashSet<>();
        for (ProposedService service : services) {
            if (service.name() == null || service.name().isBlank()) {
                errors.add("Every service must have a name");
                continue;
            }
            if (!names.add(service.name().trim().toLowerCase())) {
                errors.add("Duplicate service name: " + service.name());
            }
            if (service.timing() == null) {
                errors.add("Service '" + service.name() + "' is missing timing");
            }
            if (service.budgetEstimate() != null && service.budgetEstimate().signum() < 0) {
                errors.add("Service '" + service.name() + "' has a negative budget estimate");
            }
        }
    }

    private void validateDependencies(
        List<ProposedService> services,
        List<ProposedDependency> dependencies,
        List<String> errors
    ) {
        Set<String> serviceNames = new HashSet<>();
        for (ProposedService s : services) {
            serviceNames.add(s.name().trim().toLowerCase());
        }

        for (ProposedDependency dep : dependencies) {
            String upstream = dep.upstreamServiceName();
            String downstream = dep.downstreamServiceName();
            if (upstream == null || downstream == null) {
                errors.add("Dependency is missing upstream or downstream service name");
                continue;
            }
            if (!serviceNames.contains(upstream.trim().toLowerCase())) {
                errors.add("Dependency references unknown upstream service: " + upstream);
            }
            if (!serviceNames.contains(downstream.trim().toLowerCase())) {
                errors.add("Dependency references unknown downstream service: " + downstream);
            }
            if (upstream.trim().equalsIgnoreCase(downstream.trim())) {
                errors.add("Self-loop dependency: " + upstream + " → " + downstream);
            }
            if (dep.reason() == null || dep.reason().isBlank()) {
                errors.add("Dependency " + upstream + " → " + downstream + " is missing a reason");
            }
        }

        if (hasCycle(services, dependencies, errors)) {
            errors.add("Dependency graph contains a cycle");
        }
    }

    private void validateBudget(List<ProposedService> services, List<String> errors) {
        BigDecimal total = BigDecimal.ZERO;
        boolean anyHaveBudget = false;
        for (ProposedService s : services) {
            if (s.budgetEstimate() != null) {
                total = total.add(s.budgetEstimate());
                anyHaveBudget = true;
            }
        }
        if (!anyHaveBudget) {
            errors.add("At least one service should have a budget estimate for planning");
        }
    }

    private boolean hasCycle(
        List<ProposedService> services,
        List<ProposedDependency> dependencies,
        List<String> errors
    ) {
        java.util.Map<String, List<String>> adjacency = new java.util.HashMap<>();
        for (ProposedDependency dep : dependencies) {
            String up = dep.upstreamServiceName().trim().toLowerCase();
            String down = dep.downstreamServiceName().trim().toLowerCase();
            adjacency.computeIfAbsent(up, k -> new ArrayList<>()).add(down);
        }

        Set<String> visiting = new HashSet<>();
        Set<String> visited = new HashSet<>();
        for (ProposedService service : services) {
            String name = service.name().trim().toLowerCase();
            if (hasCycle(name, adjacency, visiting, visited)) {
                return true;
            }
        }
        return false;
    }

    private boolean hasCycle(
        String node,
        java.util.Map<String, List<String>> adjacency,
        Set<String> visiting,
        Set<String> visited
    ) {
        if (visited.contains(node)) return false;
        if (!visiting.add(node)) return true;
        for (String next : adjacency.getOrDefault(node, List.of())) {
            if (hasCycle(next, adjacency, visiting, visited)) return true;
        }
        visiting.remove(node);
        visited.add(node);
        return false;
    }
}
