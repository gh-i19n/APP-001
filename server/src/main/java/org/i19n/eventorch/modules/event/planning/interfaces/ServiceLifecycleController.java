package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.planning.ServiceLifecycleTransitionService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/planning/services/{serviceId}")
@RequiredArgsConstructor
public class ServiceLifecycleController {

    private final ServiceLifecycleTransitionService lifecycleTransitionService;

    public record TransitionLifecycleRequest(@NotBlank String lifecycleStatus) {}

    @PatchMapping("/lifecycle")
    @PreAuthorize("@eventPerms.canServiceAction(#serviceId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse.ServiceNode>> transitionLifecycle(
        @PathVariable UUID serviceId,
        @Valid @RequestBody TransitionLifecycleRequest request
    ) {
        UUID planId = lifecycleTransitionService.resolvePlanId(serviceId);
        return ResponseEntity.ok(ApiResponse.success(
            lifecycleTransitionService.transitionLifecycle(planId, serviceId, request.lifecycleStatus())));
    }
}
