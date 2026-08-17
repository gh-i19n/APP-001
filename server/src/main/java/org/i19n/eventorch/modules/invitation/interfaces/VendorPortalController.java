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
import java.time.LocalDate;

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

    /** Accepts one vendor invoice and leaves it pending planner approval. */
    @PostMapping("/{token}/invoices")
    public ResponseEntity<ApiResponse<Void>> submitInvoice(
        @PathVariable String token,
        @RequestBody SubmitInvoiceRequest request
    ) {
        vendorPortalService.submitInvoice(token, new VendorPortalService.SubmitInvoiceCommand(
            request.engagementId(), request.amount(), request.reference(),
            request.description(), request.invoiceDate()));
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    /** Accepts provider evidence for one awarded deliverable. */
    @PostMapping("/{token}/deliverables")
    public ResponseEntity<ApiResponse<Void>> submitDeliverable(
        @PathVariable String token,
        @RequestBody SubmitDeliverableRequest request
    ) {
        vendorPortalService.submitDeliverable(token, new VendorPortalService.SubmitDeliverableCommand(
            request.deliverableId(), request.evidenceUrl(), request.note()));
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

    public record SubmitInvoiceRequest(
        UUID engagementId,
        BigDecimal amount,
        String reference,
        String description,
        LocalDate invoiceDate
    ) {}

    public record SubmitDeliverableRequest(
        UUID deliverableId,
        String evidenceUrl,
        String note
    ) {}
}
