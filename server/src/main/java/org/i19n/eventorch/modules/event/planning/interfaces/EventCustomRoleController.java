package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.EventCustomRoleService;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventAuthorizationAction;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRoleScope;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventCustomRole;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventCustomRoleAssignment;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.Set;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}/roles")
@RequiredArgsConstructor
public class EventCustomRoleController {
    private final EventService eventService;
    private final EventCustomRoleService roleService;

    public record RoleRequest(
        @NotBlank @Size(max = 80) String name,
        @Size(max = 500) String description,
        @NotNull EventRoleScope scope,
        @NotNull Set<EventAuthorizationAction> permissions
    ) {}

    public record RoleUpdateRequest(
        @NotBlank @Size(max = 80) String name,
        @Size(max = 500) String description,
        @NotNull Long version,
        @NotNull Set<EventAuthorizationAction> permissions
    ) {}

    public record AssignmentRequest(
        @NotNull UUID roleId,
        @NotNull UUID teamMemberId,
        UUID resourceId
    ) {}

    public record RoleResponse(
        UUID id, String name, String description, EventRoleScope scope,
        Set<EventAuthorizationAction> permissions, long version
    ) {
        static RoleResponse from(EventCustomRole role) {
            return new RoleResponse(role.getId(), role.getName(), role.getDescription(),
                role.getScope(), Set.copyOf(role.getPermissions()), role.getVersion());
        }
    }

    public record AssignmentResponse(
        UUID id, UUID roleId, UUID teamMemberId, UUID resourceId
    ) {
        static AssignmentResponse from(EventCustomRoleAssignment assignment) {
            return new AssignmentResponse(assignment.getId(), assignment.getRoleId(),
                assignment.getTeamMemberId(), assignment.getResourceId());
        }
    }

    public record RoleCatalogue(
        List<RoleResponse> customRoles,
        List<AssignmentResponse> assignments,
        Set<EventAuthorizationAction> eventPermissions,
        Set<EventAuthorizationAction> packagePermissions,
        Set<EventAuthorizationAction> servicePermissions
    ) {}

    @GetMapping
    @PreAuthorize("@eventPerms.isLeadPlanner(#eventId)")
    public ResponseEntity<ApiResponse<RoleCatalogue>> list(@PathVariable String eventId) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.ok(ApiResponse.success(new RoleCatalogue(
            roleService.list(resolvedId).stream().map(RoleResponse::from).toList(),
            roleService.assignments(resolvedId).stream().map(AssignmentResponse::from).toList(),
            EventCustomRoleService.allowedGrants(EventRoleScope.EVENT),
            EventCustomRoleService.allowedGrants(EventRoleScope.PACKAGE),
            EventCustomRoleService.allowedGrants(EventRoleScope.SERVICE)
        )));
    }

    @PostMapping
    @PreAuthorize("@eventPerms.isLeadPlanner(#eventId)")
    public ResponseEntity<ApiResponse<RoleResponse>> create(
        @PathVariable String eventId, @Valid @RequestBody RoleRequest request) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            RoleResponse.from(roleService.create(resolvedId, request.name(), request.description(),
                request.scope(), request.permissions()))));
    }

    @PutMapping("/{roleId}")
    @PreAuthorize("@eventPerms.isLeadPlanner(#eventId)")
    public ResponseEntity<ApiResponse<RoleResponse>> update(
        @PathVariable String eventId, @PathVariable UUID roleId,
        @Valid @RequestBody RoleUpdateRequest request) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.ok(ApiResponse.success(RoleResponse.from(
            roleService.update(resolvedId, roleId, request.version(), request.name(),
                request.description(), request.permissions()))));
    }

    @DeleteMapping("/{roleId}")
    @PreAuthorize("@eventPerms.isLeadPlanner(#eventId)")
    public ResponseEntity<Void> archive(@PathVariable String eventId, @PathVariable UUID roleId) {
        roleService.archive(eventService.findEventByIdOrSlug(eventId).getId(), roleId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/assignments")
    @PreAuthorize("@eventPerms.isLeadPlanner(#eventId)")
    public ResponseEntity<ApiResponse<AssignmentResponse>> assign(
        @PathVariable String eventId, @Valid @RequestBody AssignmentRequest request) {
        UUID resolvedId = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            AssignmentResponse.from(roleService.assign(resolvedId, request.roleId(),
                request.teamMemberId(), request.resourceId()))));
    }

    @DeleteMapping("/assignments/{assignmentId}")
    @PreAuthorize("@eventPerms.isLeadPlanner(#eventId)")
    public ResponseEntity<Void> unassign(
        @PathVariable String eventId, @PathVariable UUID assignmentId) {
        roleService.unassign(eventService.findEventByIdOrSlug(eventId).getId(), assignmentId);
        return ResponseEntity.noContent().build();
    }
}
