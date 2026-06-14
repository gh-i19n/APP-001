package org.i19n.eventorch.modules.invitation.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.invitation.application.ClientPortalService;
import org.i19n.eventorch.modules.invitation.application.ExternalPortalAccessService;
import org.i19n.eventorch.modules.invitation.interfaces.dto.PortalAccessResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequiredArgsConstructor
public class ClientPortalController {

    private final ExternalPortalAccessService portalAccessService;
    private final ClientPortalService clientPortalService;

    @GetMapping("/api/v1/events/{eventId}/client-portal-access")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'READ')")
    public ResponseEntity<ApiResponse<List<PortalAccessResponse>>> listAccess(@PathVariable String eventId) {
        List<PortalAccessResponse> response = portalAccessService.listClientPortalAccess(eventId)
            .stream()
            .map(PortalAccessResponse::from)
            .toList();
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/api/v1/events/{eventId}/client-contacts/{contactId}/client-portal-access")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<PortalAccessResponse>> grantAccess(
        @PathVariable String eventId,
        @PathVariable UUID contactId
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            PortalAccessResponse.from(portalAccessService.grantClientPortalAccess(eventId, contactId))
        ));
    }

    @DeleteMapping("/api/v1/events/{eventId}/client-portal-access/{accessId}")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<PortalAccessResponse>> revokeAccess(
        @PathVariable String eventId,
        @PathVariable UUID accessId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            PortalAccessResponse.from(portalAccessService.revokeClientPortalAccess(eventId, accessId))
        ));
    }

    @GetMapping("/api/v1/client/{token}")
    public ResponseEntity<ApiResponse<ClientPortalService.ClientPortalView>> getPortal(@PathVariable String token) {
        return ResponseEntity.ok(ApiResponse.success(clientPortalService.getPortal(token)));
    }

    @PostMapping("/api/v1/client/{token}/approvals/{approvalId}/decide")
    public ResponseEntity<ApiResponse<Void>> decideApproval(
        @PathVariable String token,
        @PathVariable UUID approvalId,
        @RequestBody DecisionRequest request
    ) {
        clientPortalService.decideApproval(token, approvalId, request.decision(), request.comment());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    public record DecisionRequest(String decision, String comment) {}
}
