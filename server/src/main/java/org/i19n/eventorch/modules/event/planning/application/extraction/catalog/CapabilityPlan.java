package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;

import java.util.List;

/**
 * Everything one capability can contain: the services it can buy and the tasks
 * the team performs under it.
 *
 * This replaces {@code WorkstreamDefinition}. The difference is not cosmetic —
 * a workstream was a lane invented between the budget's headings and the work
 * itself, so thirteen lanes mapped onto nine headings and the two views could
 * not be read against each other. A capability *is* the budget heading, so
 * there is nothing left to reconcile.
 *
 * Services and tasks are separate lists rather than one list of "items" because
 * they have genuinely different lifecycles: a service has a provider, a
 * contract, and a readiness score; a task has an assignee and a status. Keeping
 * them apart in the type is what stops them from being nested later.
 */
public record CapabilityPlan(
    EventCapability capability,
    List<ServiceDefinition> services,
    List<TaskDefinition> tasks
) {
    public CapabilityPlan {
        services = services == null ? List.of() : List.copyOf(services);
        tasks = tasks == null ? List.of() : List.copyOf(tasks);
    }

    /** Rebuilds this capability with a narrowed service list, keeping its tasks. */
    public CapabilityPlan withServices(List<ServiceDefinition> narrowedServices) {
        return new CapabilityPlan(capability, narrowedServices, tasks);
    }

    /** Whether the capability would generate nothing at all. */
    public boolean isEmpty() {
        return services.isEmpty() && tasks.isEmpty();
    }
}
