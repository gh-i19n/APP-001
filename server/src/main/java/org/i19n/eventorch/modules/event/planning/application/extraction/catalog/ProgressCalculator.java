package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.springframework.stereotype.Component;

import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/**
 * The canonical engine for "how far along is this?" — the single place service,
 * capability, and whole-plan progress are computed.
 *
 * <p>Progress used to be averaged per workstream. It now averages per
 * capability, because the lane layer is gone: a service reports under the same
 * heading its money does, so grouping by capability is the only grouping the
 * budget and the plan both agree on.
 *
 * <p>Note what is <em>not</em> counted here: tasks. A task is internal work with
 * no provider and no readiness score, so folding it into a percentage built from
 * service lifecycle states would mix two different scales. Capability progress
 * means "how far along is the work we are buying".
 *
 * <p>This is a subsystem component per the backend rules — stateless, no
 * repository access. Callers load the aggregates and pass them in.
 */
@Component
public class ProgressCalculator {

    public int serviceProgress(ServiceRequirement service) {
        if (service == null || service.getStatus() == null) return 0;
        int definitionProgress = serviceDefinitionProgress(service);
        return switch (service.getStatus()) {
            case NOT_APPLICABLE -> 0;
            case IDENTIFIED, MISSING -> 0;
            case NEEDS_REVIEW -> 10;
            case REQUIRED, OPTIONAL -> Math.min(definitionProgress, 60);
            case SCOPED -> Math.max(80, definitionProgress);
            case VALIDATED, READY_FOR_COORDINATION, CONFIRMED -> 100;
        };
    }

    /**
     * Weighted progress across one capability's services, where a
     * higher-priority service counts for more.
     *
     * <p>Returns null rather than 0 for a capability with nothing to measure —
     * "no funded services here" and "none of the work has started" are different
     * states, and rendering the first as 0% would misreport Team &amp; Delivery,
     * which legitimately holds tasks and no services at all.
     */
    public Integer capabilityProgress(List<ServiceRequirement> services) {
        if (services == null) return null;
        int weightedSum = 0;
        int totalWeight = 0;
        for (ServiceRequirement s : services) {
            if (s.getStatus() == ServiceRequirementStatus.NOT_APPLICABLE) continue;
            int weight = weight(s.getPriority());
            weightedSum += serviceProgress(s) * weight;
            totalWeight += weight;
        }
        if (totalWeight == 0) return null;
        return Math.round((float) weightedSum / totalWeight);
    }

    /**
     * Plan progress under hypothetical service statuses — used by the impact
     * preview to answer "if this change lands, where would readiness end up?"
     * without writing anything.
     */
    public Integer planProgressWithStatusOverrides(
        List<ServiceRequirement> allServices,
        Map<UUID, ServiceRequirementStatus> statusOverrides
    ) {
        return averageAcrossCapabilities(
            allServices, services -> capabilityProgressWithOverrides(services, statusOverrides));
    }

    private Integer capabilityProgressWithOverrides(
        List<ServiceRequirement> services,
        Map<UUID, ServiceRequirementStatus> statusOverrides
    ) {
        if (services == null) return null;
        int weightedSum = 0;
        int totalWeight = 0;
        for (ServiceRequirement s : services) {
            ServiceRequirementStatus eff = statusOverrides.getOrDefault(s.getId(), s.getStatus());
            if (eff == ServiceRequirementStatus.NOT_APPLICABLE) continue;
            int weight = weight(s.getPriority());
            weightedSum += serviceProgressWithStatus(s, eff) * weight;
            totalWeight += weight;
        }
        if (totalWeight == 0) return null;
        return Math.round((float) weightedSum / totalWeight);
    }

    private int serviceProgressWithStatus(ServiceRequirement service, ServiceRequirementStatus status) {
        if (status == null) return 0;
        return switch (status) {
            case NOT_APPLICABLE -> 0;
            case IDENTIFIED, MISSING -> 0;
            case NEEDS_REVIEW -> 10;
            case REQUIRED, OPTIONAL -> Math.min(serviceDefinitionProgress(service), 60);
            case SCOPED -> Math.max(80, serviceDefinitionProgress(service));
            case VALIDATED, READY_FOR_COORDINATION, CONFIRMED -> 100;
        };
    }

    /**
     * Progress across the whole plan, averaged over the capabilities that hold
     * services.
     *
     * <p>Averaging per capability rather than over the flat service list is
     * deliberate: it stops a capability that happens to contain many small
     * services from dominating the number and drowning out one that contains a
     * single critical service.
     */
    public Integer planProgress(List<ServiceRequirement> allServices) {
        return averageAcrossCapabilities(allServices, this::capabilityProgress);
    }

    /**
     * Groups services by their capability and averages each group's progress.
     *
     * <p>Groups are derived from the services themselves rather than from a
     * passed-in list of headings, so a capability contributes exactly when it
     * has something to measure. Each group is weighted by its highest-priority
     * service — with the lane gone there is no capability-level priority to read,
     * and the most urgent thing inside a capability is the fair proxy for how
     * much that capability matters.
     *
     * <p>Services with no capability are excluded rather than pooled: an
     * unplaced service is a state to surface to the planner, not something to
     * average into a headline number.
     */
    private Integer averageAcrossCapabilities(
        List<ServiceRequirement> allServices,
        java.util.function.Function<List<ServiceRequirement>, Integer> groupProgress
    ) {
        if (allServices == null || allServices.isEmpty()) return null;

        Map<EventCapability, List<ServiceRequirement>> byCapability = new LinkedHashMap<>();
        for (ServiceRequirement service : allServices) {
            if (service.getCapabilityType() == null) continue;
            byCapability
                .computeIfAbsent(service.getCapabilityType(), key -> new java.util.ArrayList<>())
                .add(service);
        }
        if (byCapability.isEmpty()) return null;

        int weightedSum = 0;
        int totalWeight = 0;
        for (List<ServiceRequirement> group : byCapability.values()) {
            Integer progress = groupProgress.apply(group);
            if (progress == null) continue;
            int weight = group.stream().mapToInt(s -> weight(s.getPriority())).max().orElse(2);
            weightedSum += progress * weight;
            totalWeight += weight;
        }
        if (totalWeight == 0) return null;
        return Math.round((float) weightedSum / totalWeight);
    }

    private int weight(Priority priority) {
        if (priority == null) return 2;
        return switch (priority) {
            case CRITICAL -> 4;
            case HIGH -> 3;
            case MEDIUM -> 2;
            case LOW -> 1;
        };
    }

    private int serviceDefinitionProgress(ServiceRequirement service) {
        int score = 0;
        if (hasCoreDecision(service)) score += 20;
        if (hasBasics(service)) score += 20;
        if (hasScopeOrRequirements(service)) score += 20;
        if (hasTimingDetails(service)) score += 20;
        if (hasRiskOrDependencyContext(service)) score += 20;
        return score;
    }

    private boolean hasCoreDecision(ServiceRequirement service) {
        return service.getStatus() == ServiceRequirementStatus.REQUIRED
            || service.getStatus() == ServiceRequirementStatus.OPTIONAL
            || service.getStatus() == ServiceRequirementStatus.SCOPED
            || service.getStatus() == ServiceRequirementStatus.VALIDATED
            || service.getStatus() == ServiceRequirementStatus.READY_FOR_COORDINATION
            || service.getStatus() == ServiceRequirementStatus.CONFIRMED;
    }

    private boolean hasBasics(ServiceRequirement service) {
        return hasText(service.getServiceName())
            && hasText(service.getCategory())
            && service.getPriority() != null
            && service.getTiming() != null
            && (service.getCapabilityType() != null
                || hasText(service.getSuggestedOwnerRole())
                || hasText(service.getOwnerJson()));
    }

    private boolean hasScopeOrRequirements(ServiceRequirement service) {
        return hasText(service.getScopeJson())
            || hasText(service.getRequirementsJson())
            || hasText(service.getDeliverablesJson())
            || hasText(service.getDescription());
    }

    private boolean hasTimingDetails(ServiceRequirement service) {
        return hasText(service.getTimingDetailsJson()) || service.getTiming() != null;
    }

    private boolean hasRiskOrDependencyContext(ServiceRequirement service) {
        return hasText(service.getDependenciesJson())
            || hasText(service.getRiskIfMissing())
            || hasText(service.getConstraintsJson())
            || hasText(service.getReadinessJson());
    }

    private boolean hasText(String value) {
        return value != null && !value.isBlank();
    }
}
