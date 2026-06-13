package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.domain.planning.Workstream;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;
import java.util.UUID;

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

    public Integer workstreamProgress(List<ServiceRequirement> services) {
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

    public Integer planProgressWithStatusOverrides(
        List<Workstream> workstreams,
        List<ServiceRequirement> allServices,
        Map<UUID, ServiceRequirementStatus> statusOverrides
    ) {
        if (workstreams == null || workstreams.isEmpty()) return null;
        int weightedSum = 0;
        int totalWeight = 0;
        for (Workstream w : workstreams) {
            List<ServiceRequirement> wsServices = allServices.stream()
                .filter(s -> w.getWorkstreamCode() != null
                    && w.getWorkstreamCode().equals(s.getWorkstreamId()))
                .toList();
            Integer wsProgress = workstreamProgressWithOverrides(wsServices, statusOverrides);
            if (wsProgress == null) continue;
            int weight = weight(w.getPriority());
            weightedSum += wsProgress * weight;
            totalWeight += weight;
        }
        if (totalWeight == 0) return null;
        return Math.round((float) weightedSum / totalWeight);
    }

    private Integer workstreamProgressWithOverrides(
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

    public Integer planProgress(List<Workstream> workstreams, List<ServiceRequirement> allServices) {
        if (workstreams == null || workstreams.isEmpty()) return null;
        int weightedSum = 0;
        int totalWeight = 0;
        for (Workstream w : workstreams) {
            List<ServiceRequirement> wsServices = allServices.stream()
                .filter(s -> w.getWorkstreamCode() != null
                    && w.getWorkstreamCode().equals(s.getWorkstreamId()))
                .toList();
            Integer wsProgress = workstreamProgress(wsServices);
            if (wsProgress == null) continue;
            int weight = weight(w.getPriority());
            weightedSum += wsProgress * weight;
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
            && (hasText(service.getWorkstreamId())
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
