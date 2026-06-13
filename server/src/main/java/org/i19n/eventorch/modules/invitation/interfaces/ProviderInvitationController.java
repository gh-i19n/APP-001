package org.i19n.eventorch.modules.invitation.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.invitation.application.ProviderInvitationService;
import org.i19n.eventorch.modules.invitation.domain.model.ProviderInvitation;
import org.i19n.eventorch.modules.invitation.interfaces.dto.InviteProviderRequest;
import org.i19n.eventorch.modules.invitation.interfaces.dto.ProviderInvitationResponse;
import org.i19n.eventorch.modules.invitation.interfaces.dto.RespondToInvitationRequest;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/invitations")
@RequiredArgsConstructor
public class ProviderInvitationController {

    private final ProviderInvitationService invitationService;

    @PostMapping
    public ResponseEntity<ApiResponse<ProviderInvitationResponse>> invite(
        @Valid @RequestBody InviteProviderRequest request
    ) {
        LocalDate eventDate = request.eventDate() != null ? LocalDate.parse(request.eventDate()) : null;
        ProviderInvitation invitation = invitationService.inviteForServiceRequirement(
            request.serviceRequirementId(),
            request.providerId(),
            request.providerName(),
            request.providerPhone(),
            request.serviceName(),
            request.eventName(),
            eventDate
        );
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(ProviderInvitationResponse.from(invitation)));
    }

    @PostMapping("/{token}/respond")
    public ResponseEntity<Void> respond(
        @PathVariable String token,
        @Valid @RequestBody RespondToInvitationRequest request
    ) {
        invitationService.respond(token, request.decision());
        return ResponseEntity.noContent().build();
    }
}
