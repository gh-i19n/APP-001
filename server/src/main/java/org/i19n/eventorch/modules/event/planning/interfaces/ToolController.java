package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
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

    @GetMapping
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'READ')")
    public ResponseEntity<ApiResponse<List<ToolActivationService.EventToolView>>> listTools(
        @PathVariable UUID eventId
    ) {
        return ResponseEntity.ok(ApiResponse.success(toolActivationService.getToolsForEvent(eventId)));
    }

    @GetMapping("/capability/{capability}")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'READ')")
    public ResponseEntity<ApiResponse<List<ToolActivationService.EventToolView>>> listByCapability(
        @PathVariable UUID eventId,
        @PathVariable EventCapability capability
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            toolActivationService.getToolsForCapability(eventId, capability)));
    }

    @PostMapping("/{toolId}/activate")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<ToolActivationService.EventToolView>> activate(
        @PathVariable UUID eventId,
        @PathVariable String toolId
    ) {
        toolActivationService.activate(eventId, toolId, tenantContext.getUserId());
        List<ToolActivationService.EventToolView> views = toolActivationService.getToolsForEvent(eventId);
        ToolActivationService.EventToolView view = views.stream()
            .filter(t -> t.toolId().equals(toolId))
            .findFirst()
            .orElseThrow();
        return ResponseEntity.ok(ApiResponse.success(view));
    }

    @DeleteMapping("/{toolId}")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<Void>> deactivate(
        @PathVariable UUID eventId,
        @PathVariable String toolId
    ) {
        toolActivationService.deactivate(eventId, toolId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
