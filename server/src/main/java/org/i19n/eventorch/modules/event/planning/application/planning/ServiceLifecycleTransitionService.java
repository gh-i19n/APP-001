package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.CorporatePlanGenerationService;
import org.i19n.eventorch.modules.event.planning.application.PlanningDashboardSnapshotService;
import org.i19n.eventorch.modules.event.planning.application.port.ServiceRequirementPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceRequirement;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ServiceLifecycleTransitionService {

    private final CorporatePlanGenerationService planGenerationService;
    private final PlanningDashboardSnapshotService dashboardSnapshotService;
    private final ServiceRequirementPort serviceRequirementPort;

    public UUID resolvePlanId(UUID serviceId) {
        return serviceRequirementPort.findServiceRequirementById(serviceId)
            .map(ServiceRequirement::getPlanId)
            .orElseThrow(() -> new IllegalArgumentException("Service not found: " + serviceId));
    }

    @Transactional
    public PlanningDashboardSnapshotResponse.ServiceNode transitionLifecycle(
        UUID planId,
        UUID serviceId,
        String lifecycleStatus
    ) {
        planGenerationService.updateServiceLifecycle(planId, serviceId, lifecycleStatus);
        PlanningDashboardSnapshotResponse snapshot = dashboardSnapshotService.getByPlanId(planId);
        return snapshot.serviceGraph().nodes().stream()
            .filter(n -> n.id().equals(serviceId))
            .findFirst()
            .orElse(null);
    }
}
