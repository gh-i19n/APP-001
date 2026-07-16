package org.i19n.eventorch.modules.invitation.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.invitation.application.ProviderInvitationService;
import org.i19n.eventorch.modules.invitation.domain.model.ProviderInvitation;
import org.i19n.eventorch.modules.invitation.interfaces.dto.InviteProviderRequest;
import org.i19n.eventorch.modules.invitation.interfaces.dto.ProviderInvitationResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.LocalDate;

@RestController
@RequestMapping("/api/v1/invitations")
@RequiredArgsConstructor
public class ProviderInvitationController {

    private final ProviderInvitationService invitationService;

    @PostMapping
    public ResponseEntity<ApiResponse<ProviderInvitationResponse>> invite(
            @Valid @RequestBody InviteProviderRequest request) {
        LocalDate eventDate = request.eventDate() != null && !request.eventDate().isBlank()
                ? LocalDate.parse(request.eventDate())
                : null;
        ProviderInvitation invitation = invitationService.inviteForServiceRequirement(
                request.serviceRequirementId(),
                request.providerId(),
                request.providerName(),
                request.providerPhone(),
                request.serviceName(),
                request.eventName(),
                eventDate);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(ApiResponse.success(ProviderInvitationResponse.from(invitation)));
    }
}
