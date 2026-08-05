package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.EventIdResolver;
import org.i19n.eventorch.modules.event.planning.application.ToolActivationService;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/planning/events/{eventId}/tools")
@RequiredArgsConstructor
public class ToolController {

    private final ToolActivationService toolActivationService;
    private final TenantContext tenantContext;
    private final EventIdResolver eventIdResolver;

    @GetMapping
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<List<ToolActivationService.EventToolView>>> listTools(
        @PathVariable String eventId
    ) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        return ResponseEntity.ok(ApiResponse.success(toolActivationService.getToolsForEvent(resolvedId)));
    }

    @GetMapping("/capability/{capability}")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<List<ToolActivationService.EventToolView>>> listByCapability(
        @PathVariable String eventId,
        @PathVariable EventCapability capability
    ) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        return ResponseEntity.ok(ApiResponse.success(
            toolActivationService.getToolsForCapability(resolvedId, capability)));
    }

    @PostMapping("/{toolId}/activate")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'GOVERN_COORDINATION')")
    public ResponseEntity<ApiResponse<ToolActivationService.EventToolView>> activate(
        @PathVariable String eventId,
        @PathVariable String toolId
    ) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        toolActivationService.activate(resolvedId, toolId, tenantContext.getUserId());
        List<ToolActivationService.EventToolView> views = toolActivationService.getToolsForEvent(resolvedId);
        ToolActivationService.EventToolView view = views.stream()
            .filter(t -> t.toolId().equals(toolId))
            .findFirst()
            .orElseThrow();
        return ResponseEntity.ok(ApiResponse.success(view));
    }

    @DeleteMapping("/{toolId}")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'GOVERN_COORDINATION')")
    public ResponseEntity<ApiResponse<Void>> deactivate(
        @PathVariable String eventId,
        @PathVariable String toolId
    ) {
        UUID resolvedId = eventIdResolver.resolve(eventId);
        toolActivationService.deactivate(resolvedId, toolId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
