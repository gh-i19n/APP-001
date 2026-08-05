package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.CommercialGuardrailService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationCommercialMutationResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationCommercialRequests;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Translates Concept commercial-guardrail HTTP requests into one application
 * use case each; all authority and invariants live in the service.
 */
@RestController
@RequestMapping("/api/v1/events/{eventId}/commercial-guardrail")
@RequiredArgsConstructor
public class CommercialGuardrailController {

    private final CommercialGuardrailService guardrailService;

    /** Returns the current Concept commercial boundary. */
    @GetMapping
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Guardrail>> get(
        @PathVariable String eventId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Guardrail.from(
                guardrailService.get(eventId))));
    }

    /** Creates or edits an unconfirmed commercial guardrail. */
    @PutMapping
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_COMMERCIALS')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Guardrail>> save(
        @PathVariable String eventId,
        @Valid @RequestBody CoordinationCommercialRequests.SaveGuardrail request
    ) {
        var command = new CommercialGuardrailService.SaveGuardrailCommand(
            request.currency(), request.targetAmount(), request.ceilingAmount(),
            request.assumptions());
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Guardrail.from(
                guardrailService.save(eventId, command))));
    }

    /** Confirms the guardrail for inclusion in the Concept baseline. */
    @PostMapping("/confirm")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_COMMERCIALS')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Guardrail>> confirm(
        @PathVariable String eventId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Guardrail.from(
                guardrailService.confirm(eventId))));
    }

    /** Reopens the guardrail for an explicit amendment. */
    @PostMapping("/reopen")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_COMMERCIALS')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Guardrail>> reopen(
        @PathVariable String eventId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Guardrail.from(
                guardrailService.reopen(eventId))));
    }
}
