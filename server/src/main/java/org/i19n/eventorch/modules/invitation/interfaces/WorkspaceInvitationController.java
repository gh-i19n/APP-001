package org.i19n.eventorch.modules.invitation.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.enums.EventRole;
import org.i19n.eventorch.modules.invitation.application.WorkspaceInvitationService;
import org.i19n.eventorch.modules.invitation.domain.WorkspaceInvitation;
import org.i19n.eventorch.modules.invitation.interfaces.dto.AcceptWorkspaceInviteRequest;
import org.i19n.eventorch.modules.invitation.interfaces.dto.SendWorkspaceInviteRequest;
import org.i19n.eventorch.modules.invitation.interfaces.dto.WorkspaceInvitationResponse;
import org.i19n.eventorch.modules.organization.application.result.AuthenticationResult;
import org.i19n.eventorch.modules.organization.interfaces.dto.RegistrationResponse;
import org.i19n.eventorch.modules.event.application.EventService;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.infrastructure.repository.EventRepository;
import org.i19n.eventorch.modules.organization.domain.model.User;
import org.i19n.eventorch.modules.organization.infrastructure.UserRepository;
import org.i19n.eventorch.shared.dto.ApiResponse;
import org.i19n.eventorch.shared.infrastructure.TenantContext;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class WorkspaceInvitationController {

    private final WorkspaceInvitationService invitationService;
    private final EventService eventService;
    private final EventRepository eventRepository;
    private final UserRepository userRepository;
    private final TenantContext tenantContext;

    /** Send an invitation — requires MANAGE_TEAM on the event. */
    @PostMapping("/api/v1/events/{eventId}/workspace-invitations")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'MANAGE_TEAM')")
    public ResponseEntity<ApiResponse<WorkspaceInvitationResponse>> send(
        @PathVariable String eventId,
        @Valid @RequestBody SendWorkspaceInviteRequest request
    ) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        return invitationService.send(
            event.getId(),
            tenantContext.getUserId(),
            request.email(),
            request.displayName(),
            request.eventRole() != null ? request.eventRole() : EventRole.COLLABORATOR
        ).map(invitation -> {
            String inviterName = resolveUserName(tenantContext.getUserId());
            return ResponseEntity.status(HttpStatus.CREATED)
                .<ApiResponse<WorkspaceInvitationResponse>>body(
                    ApiResponse.success(WorkspaceInvitationResponse.from(invitation, event.getName(), inviterName))
                );
        }).orElseGet(() -> ResponseEntity.ok(ApiResponse.success(null)));
    }

    /** List pending invitations for an event — requires MANAGE_TEAM. */
    @GetMapping("/api/v1/events/{eventId}/workspace-invitations")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'MANAGE_TEAM')")
    public ResponseEntity<ApiResponse<List<WorkspaceInvitationResponse>>> list(
        @PathVariable String eventId
    ) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        List<WorkspaceInvitationResponse> responses = invitationService.listByEvent(event.getId()).stream()
            .map(inv -> WorkspaceInvitationResponse.from(inv, event.getName(), resolveUserName(inv.getInvitedByUserId())))
            .toList();
        return ResponseEntity.ok(ApiResponse.success(responses));
    }

    /** Revoke a pending invitation — requires MANAGE_TEAM. */
    @DeleteMapping("/api/v1/events/{eventId}/workspace-invitations/{invitationId}")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'MANAGE_TEAM')")
    public ResponseEntity<ApiResponse<Void>> revoke(
        @PathVariable String eventId,
        @PathVariable UUID invitationId
    ) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        invitationService.revoke(event.getId(), invitationId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    /** Public — look up invite details by token (for the accept page to render). */
    @GetMapping("/api/v1/workspace-invitations/{token}")
    public ResponseEntity<ApiResponse<WorkspaceInvitationResponse>> getByToken(
        @PathVariable String token
    ) {
        WorkspaceInvitation invitation = invitationService.getByToken(token);
        Event event = eventRepository.findById(invitation.getEventId()).orElseThrow();
        String inviterName = resolveUserName(invitation.getInvitedByUserId());
        return ResponseEntity.ok(ApiResponse.success(
            WorkspaceInvitationResponse.from(invitation, event.getName(), inviterName)));
    }

    /** Public — accept an invitation and return session tokens. */
    @PostMapping("/api/v1/workspace-invitations/{token}/accept")
    public ResponseEntity<ApiResponse<RegistrationResponse>> accept(
        @PathVariable String token,
        @Valid @RequestBody AcceptWorkspaceInviteRequest request
    ) {
        AuthenticationResult result = invitationService.accept(
            token,
            request.password(),
            request.firstName(),
            request.lastName()
        );
        return ResponseEntity.ok(ApiResponse.success(RegistrationResponse.from(result)));
    }

    private String resolveUserName(UUID userId) {
        if (userId == null) return "Your team";
        return userRepository.findById(userId)
            .map(u -> u.getFirstName() + " " + u.getLastName())
            .orElse("Your team");
    }
}
