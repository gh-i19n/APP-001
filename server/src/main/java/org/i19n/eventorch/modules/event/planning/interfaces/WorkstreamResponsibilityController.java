package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.WorkstreamResponsibilityService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CreateWorkstreamResponsibilityRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.UpdateWorkstreamResponsibilityRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.WorkItemResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Translates responsibility HTTP commands into one application use case per
 * handler. Internal responsibilities never pass through a service endpoint.
 */
@RestController
@RequestMapping("/api/v1/planning/plans/{planId}/workstreams/{workstreamId}/responsibilities")
@RequiredArgsConstructor
public class WorkstreamResponsibilityController {

    private final WorkstreamResponsibilityService responsibilityService;
    private final TenantContext tenantContext;

    /** Creates an internal responsibility beneath the selected workstream. */
    @PostMapping
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<WorkItemResponse>> create(
            @PathVariable UUID planId,
            @PathVariable UUID workstreamId,
            @Valid @RequestBody CreateWorkstreamResponsibilityRequest request) {
        var command = new WorkstreamResponsibilityService.CreateCommand(
                tenantContext.getOrganizationId(), tenantContext.getUserId(),
                planId, workstreamId, request.title(), request.description(),
                request.suggestedOwnerRole(), request.priority(), request.assignedTeamMemberId());
        return ResponseEntity.status(HttpStatus.CREATED).body(
                ApiResponse.success(WorkItemResponse.from(responsibilityService.create(command))));
    }

    /** Updates responsibility content, status, or assignment. */
    @PatchMapping("/{responsibilityId}")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<WorkItemResponse>> update(
            @PathVariable UUID planId,
            @PathVariable UUID workstreamId,
            @PathVariable UUID responsibilityId,
            @Valid @RequestBody UpdateWorkstreamResponsibilityRequest request) {
        var command = new WorkstreamResponsibilityService.UpdateCommand(
                tenantContext.getOrganizationId(), tenantContext.getUserId(),
                planId, workstreamId, responsibilityId, request.expectedVersion(),
                request.title(), request.description(), request.suggestedOwnerRole(),
                request.priority(), request.status(), request.assignedTeamMemberId(),
                request.clearAssignedTeamMember());
        return ResponseEntity.ok(
                ApiResponse.success(WorkItemResponse.from(responsibilityService.update(command))));
    }

    /** Removes one responsibility while preserving its workstream and services. */
    @DeleteMapping("/{responsibilityId}")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<Void> delete(
            @PathVariable UUID planId,
            @PathVariable UUID workstreamId,
            @PathVariable UUID responsibilityId) {
        responsibilityService.delete(new WorkstreamResponsibilityService.DeleteCommand(
                tenantContext.getOrganizationId(), tenantContext.getUserId(),
                planId, workstreamId, responsibilityId));
        return ResponseEntity.noContent().build();
    }
}
