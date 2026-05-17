package org.i19n.eventorch.modules.invitation.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.invitation.application.ProviderInvitationService;
import org.i19n.eventorch.modules.invitation.interfaces.dto.RespondToInvitationRequest;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public-by-design endpoint — the opaque token IS the authentication.
 * Permitted anonymously in {@code SecurityConfiguration}.
 */
@RestController
@RequestMapping("/api/v1/invitations")
@RequiredArgsConstructor
public class ProviderInvitationController {

    private final ProviderInvitationService invitationService;

    @PostMapping("/{token}/respond")
    public ResponseEntity<Void> respond(
        @PathVariable String token,
        @Valid @RequestBody RespondToInvitationRequest request
    ) {
        invitationService.respond(token, request.decision());
        return ResponseEntity.noContent().build();
    }
}
