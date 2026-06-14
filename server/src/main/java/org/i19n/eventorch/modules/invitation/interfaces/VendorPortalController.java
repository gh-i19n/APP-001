package org.i19n.eventorch.modules.invitation.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.invitation.application.VendorPortalService;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/vendor")
@RequiredArgsConstructor
public class VendorPortalController {

    private final VendorPortalService vendorPortalService;

    @GetMapping("/{token}")
    public ResponseEntity<ApiResponse<VendorPortalService.VendorPortalView>> getPortal(
        @PathVariable String token
    ) {
        return ResponseEntity.ok(ApiResponse.success(vendorPortalService.getPortal(token)));
    }

    @PostMapping("/{token}/requests/{invitationId}/quote")
    public ResponseEntity<ApiResponse<Void>> submitQuote(
        @PathVariable String token,
        @PathVariable UUID invitationId,
        @RequestBody SubmitQuoteRequest request
    ) {
        vendorPortalService.submitQuote(
            token,
            invitationId,
            new VendorPortalService.SubmitQuoteCommand(
                request.title(),
                request.proposedAmount(),
                request.currency(),
                request.proposedScope(),
                request.terms()
            )
        );
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @PostMapping("/{token}/requests/{invitationId}/decline")
    public ResponseEntity<ApiResponse<Void>> declineRequest(
        @PathVariable String token,
        @PathVariable UUID invitationId,
        @RequestBody DeclineRequest request
    ) {
        vendorPortalService.declineRequest(token, invitationId, request.comment());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    public record SubmitQuoteRequest(
        String title,
        BigDecimal proposedAmount,
        String currency,
        String proposedScope,
        String terms
    ) {}

    public record DeclineRequest(String comment) {}
}
