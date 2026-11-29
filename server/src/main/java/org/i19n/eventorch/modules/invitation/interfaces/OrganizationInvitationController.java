package org.i19n.eventorch.modules.invitation.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.shared.util.time.ApplicationTime;
import org.i19n.eventorch.modules.identity.domain.model.OrgRole;
import org.i19n.eventorch.modules.invitation.application.OrganizationInvitationService;
import org.i19n.eventorch.modules.invitation.domain.OrganizationInvitation;
import org.i19n.eventorch.modules.invitation.interfaces.dto.AcceptOrganizationInvitationRequest;
import org.i19n.eventorch.modules.invitation.interfaces.dto.OrganizationInvitationActionResponse;
import org.i19n.eventorch.modules.invitation.interfaces.dto.OrganizationInvitationResponse;
import org.i19n.eventorch.modules.invitation.interfaces.dto.SendOrganizationInvitationRequest;
import org.i19n.eventorch.modules.identity.interfaces.dto.RegistrationResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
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
@RequestMapping("/api/v1")
@RequiredArgsConstructor
public class OrganizationInvitationController {

    private final ApplicationTime applicationTime;

    private final OrganizationInvitationService invitationService;
    private final TenantContext tenantContext;

    @PostMapping("/organization/invitations")
    @PreAuthorize("@organizationPerms.isAdmin()")
    public ResponseEntity<ApiResponse<OrganizationInvitationActionResponse>> send(
        @Valid @RequestBody SendOrganizationInvitationRequest request
    ) {
        var result = invitationService.send(
            tenantContext.getOrganizationId(), tenantContext.getUserId(), request.email(),
            request.orgRole() == null ? OrgRole.ORG_MEMBER : OrgRole.valueOf(request.orgRole()));
        var response = new OrganizationInvitationActionResponse(
            result.outcome(), result.member(),
            result.invitation() == null ? null : toResponse(
                result.invitation(), result.organization().getName(), result.inviterName(), result.inviteUrl()),
            result.deliveryStatus(), result.inviteUrl());
        return ResponseEntity.status("INVITE_CREATED".equals(result.outcome())
                ? HttpStatus.CREATED : HttpStatus.OK)
            .body(ApiResponse.success(response));
    }

    @GetMapping("/organization/invitations")
    @PreAuthorize("@organizationPerms.isAdmin()")
    public ResponseEntity<ApiResponse<List<OrganizationInvitationResponse>>> list() {
        UUID organizationId = tenantContext.getOrganizationId();
        var organization = invitationService.resolveOrganization(organizationId);
        List<OrganizationInvitationResponse> invitations = invitationService.list(organizationId).stream()
            .map(invitation -> toResponse(invitation, organization.getName(),
                invitationService.resolveInviterName(invitation.getInvitedByUserId()),
                "PENDING".equals(invitation.getStatus()) ? invitationService.inviteUrl(invitation.getToken()) : null))
            .toList();
        return ResponseEntity.ok(ApiResponse.success(invitations));
    }

    @PostMapping("/organization/invitations/{invitationId}/resend")
    @PreAuthorize("@organizationPerms.isAdmin()")
    public ResponseEntity<ApiResponse<OrganizationInvitationActionResponse>> resend(
        @PathVariable UUID invitationId
    ) {
        var result = invitationService.resend(tenantContext.getOrganizationId(), invitationId);
        var response = new OrganizationInvitationActionResponse(
            result.outcome(), null,
            toResponse(result.invitation(), result.organization().getName(), result.inviterName(), result.inviteUrl()),
            result.deliveryStatus(), result.inviteUrl());
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @DeleteMapping("/organization/invitations/{invitationId}")
    @PreAuthorize("@organizationPerms.isAdmin()")
    public ResponseEntity<ApiResponse<Void>> revoke(@PathVariable UUID invitationId) {
        invitationService.revoke(tenantContext.getOrganizationId(), invitationId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @GetMapping("/organization-invitations/{token}")
    public ResponseEntity<ApiResponse<OrganizationInvitationResponse>> getByToken(@PathVariable String token) {
        OrganizationInvitation invitation = invitationService.getByToken(token);
        var organization = invitationService.resolveOrganization(invitation.getOrganizationId());
        return ResponseEntity.ok(ApiResponse.success(toResponse(
            invitation, organization.getName(),
            invitationService.resolveInviterName(invitation.getInvitedByUserId()), null)));
    }

    @PostMapping("/organization-invitations/{token}/accept")
    public ResponseEntity<ApiResponse<RegistrationResponse>> accept(
        @PathVariable String token,
        @Valid @RequestBody AcceptOrganizationInvitationRequest request
    ) {
        var authentication = invitationService.accept(
            token, request.password(), request.firstName(), request.lastName());
        return ResponseEntity.ok(ApiResponse.success(RegistrationResponse.from(authentication)));
    }

    private OrganizationInvitationResponse toResponse(
        OrganizationInvitation invitation,
        String organizationName,
        String inviterName,
        String inviteUrl
    ) {
        String status = "PENDING".equals(invitation.getStatus())
            && invitation.getExpiresAt().isBefore(applicationTime.now()) ? "EXPIRED" : invitation.getStatus();
        return OrganizationInvitationResponse.from(
            invitation, organizationName, inviterName, status, inviteUrl);
    }
}
