package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.application.collaboration.ServiceCoordinationService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.AssignServiceOwnerRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CreateServiceTaskRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.SaveServiceWorkspaceBriefRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ServiceCoordinationWorkspaceResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.UpdateServiceTaskRequest;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}/services/{serviceId}/coordination")
@RequiredArgsConstructor
public class ServiceCoordinationController {

    private final ServiceCoordinationService coordinationService;
    private final EventService eventService;
    private final TenantContext tenantContext;

    @GetMapping
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<ServiceCoordinationWorkspaceResponse>> getWorkspace(
        @PathVariable String eventId,
        @PathVariable UUID serviceId
    ) {
        UUID resolvedEventId = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.ok(ApiResponse.success(ServiceCoordinationWorkspaceResponse.from(
            coordinationService.getWorkspace(
                tenantContext.getOrganizationId(), resolvedEventId, serviceId
            )
        )));
    }

    @PatchMapping("/owner")
    @PreAuthorize("@eventPerms.canServiceAction(#serviceId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<ServiceCoordinationWorkspaceResponse>> assignOwner(
        @PathVariable String eventId,
        @PathVariable UUID serviceId,
        @RequestBody AssignServiceOwnerRequest request
    ) {
        UUID resolvedEventId = eventService.findEventByIdOrSlug(eventId).getId();
        var workspace = coordinationService.assignOwner(
            tenantContext.getOrganizationId(), resolvedEventId, serviceId,
            request.teamMemberId(), tenantContext.getUserId()
        );
        return ResponseEntity.ok(ApiResponse.success(
            ServiceCoordinationWorkspaceResponse.from(workspace)
        ));
    }

    @PatchMapping("/brief")
    @PreAuthorize("@eventPerms.canServiceAction(#serviceId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<ServiceCoordinationWorkspaceResponse>> saveBrief(
        @PathVariable String eventId,
        @PathVariable UUID serviceId,
        @Valid @RequestBody SaveServiceWorkspaceBriefRequest request
    ) {
        UUID resolvedEventId = eventService.findEventByIdOrSlug(eventId).getId();
        var workspace = coordinationService.saveBrief(
            tenantContext.getOrganizationId(), resolvedEventId, serviceId,
            request.briefJson(), tenantContext.getUserId()
        );
        return ResponseEntity.ok(ApiResponse.success(
            ServiceCoordinationWorkspaceResponse.from(workspace)
        ));
    }

    @PostMapping("/tasks")
    @PreAuthorize("@eventPerms.canServiceAction(#serviceId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<ServiceCoordinationWorkspaceResponse>> createTask(
        @PathVariable String eventId,
        @PathVariable UUID serviceId,
        @Valid @RequestBody CreateServiceTaskRequest request
    ) {
        UUID resolvedEventId = eventService.findEventByIdOrSlug(eventId).getId();
        var workspace = coordinationService.createTask(
            tenantContext.getOrganizationId(), resolvedEventId, serviceId,
            tenantContext.getUserId(), request.title(), request.description(),
            request.priority(), request.assignedTo(), request.dueDate()
        );
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            ServiceCoordinationWorkspaceResponse.from(workspace)
        ));
    }

    @PatchMapping("/tasks/{taskId}")
    @PreAuthorize("@eventPerms.canServiceAction(#serviceId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<ServiceCoordinationWorkspaceResponse>> updateTask(
        @PathVariable String eventId,
        @PathVariable UUID serviceId,
        @PathVariable UUID taskId,
        @RequestBody UpdateServiceTaskRequest request
    ) {
        UUID resolvedEventId = eventService.findEventByIdOrSlug(eventId).getId();
        var workspace = coordinationService.updateTask(
            tenantContext.getOrganizationId(), resolvedEventId, serviceId, taskId,
            tenantContext.getUserId(), request.title(), request.description(),
            request.clearDescription(), request.status(), request.blockedReason(),
            request.clearBlockedReason(), request.priority(), request.assignedTo(),
            request.clearAssignedTo(), request.dueDate(), request.clearDueDate()
        );
        return ResponseEntity.ok(ApiResponse.success(
            ServiceCoordinationWorkspaceResponse.from(workspace)
        ));
    }
}
