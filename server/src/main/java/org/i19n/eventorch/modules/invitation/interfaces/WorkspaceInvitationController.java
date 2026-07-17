package org.i19n.eventorch.modules.invitation.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventRole;
import org.i19n.eventorch.modules.invitation.application.WorkspaceInvitationService;
import org.i19n.eventorch.modules.invitation.domain.WorkspaceInvitation;
import org.i19n.eventorch.modules.invitation.interfaces.dto.AcceptWorkspaceInviteRequest;
import org.i19n.eventorch.modules.invitation.interfaces.dto.SendWorkspaceInviteRequest;
import org.i19n.eventorch.modules.invitation.interfaces.dto.SendWorkspaceInviteResponse;
import org.i19n.eventorch.modules.invitation.interfaces.dto.WorkspaceInvitationResponse;
import org.i19n.eventorch.modules.identity.application.result.AuthenticationResult;
import org.i19n.eventorch.modules.identity.interfaces.dto.RegistrationResponse;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class WorkspaceInvitationController {

    private final WorkspaceInvitationService invitationService;
    private final EventService eventService;
    private final TenantContext tenantContext;

    @PostMapping("/api/v1/events/{eventId}/workspace-invitations")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'MANAGE_TEAM')")
    public ResponseEntity<ApiResponse<SendWorkspaceInviteResponse>> send(
        @PathVariable String eventId,
        @Valid @RequestBody SendWorkspaceInviteRequest request
    ) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        WorkspaceInvitationService.InvitationOutcome result = invitationService.send(
            event.getId(), tenantContext.getUserId(), request.email(), request.displayName(),
            request.eventRole() != null ? request.eventRole() : EventRole.COLLABORATOR
        );
        if (result.outcome() == WorkspaceInvitationService.InvitationOutcome.Outcome.INVITE_SENT) {
            String inviterName = invitationService.resolveUserName(tenantContext.getUserId());
            return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(new SendWorkspaceInviteResponse(
                    result.outcome().name(),
                    WorkspaceInvitationResponse.from(result.invitation(), event.getName(), inviterName))));
        }
        return ResponseEntity.ok(ApiResponse.success(
            new SendWorkspaceInviteResponse(result.outcome().name(), null)));
    }

    @GetMapping("/api/v1/events/{eventId}/workspace-invitations")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'MANAGE_TEAM')")
    public ResponseEntity<ApiResponse<List<WorkspaceInvitationResponse>>> list(@PathVariable String eventId) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        List<WorkspaceInvitationResponse> responses = invitationService.listByEvent(event.getId()).stream()
            .map(inv -> WorkspaceInvitationResponse.from(inv, event.getName(), invitationService.resolveUserName(inv.getInvitedByUserId())))
            .toList();
        return ResponseEntity.ok(ApiResponse.success(responses));
    }

    @DeleteMapping("/api/v1/events/{eventId}/workspace-invitations/{invitationId}")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'MANAGE_TEAM')")
    public ResponseEntity<ApiResponse<Void>> revoke(@PathVariable String eventId, @PathVariable UUID invitationId) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        invitationService.revoke(event.getId(), invitationId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @GetMapping("/api/v1/workspace-invitations/{token}")
    public ResponseEntity<ApiResponse<WorkspaceInvitationResponse>> getByToken(@PathVariable String token) {
        WorkspaceInvitation invitation = invitationService.getByToken(token);
        String eventName = invitationService.resolveEventName(invitation.getEventId());
        String inviterName = invitationService.resolveUserName(invitation.getInvitedByUserId());
        return ResponseEntity.ok(ApiResponse.success(
            WorkspaceInvitationResponse.from(invitation, eventName, inviterName)));
    }

    @PostMapping("/api/v1/workspace-invitations/{token}/accept")
    public ResponseEntity<ApiResponse<RegistrationResponse>> accept(
        @PathVariable String token,
        @Valid @RequestBody AcceptWorkspaceInviteRequest request
    ) {
        AuthenticationResult result = invitationService.accept(
            token, request.password(), request.firstName(), request.lastName());
        return ResponseEntity.ok(ApiResponse.success(RegistrationResponse.from(result)));
    }
}
