package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.ProcurementService;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.time.LocalDate;

/** Public, token-scoped supplier entry point for one quote request. */
@RestController
@RequestMapping("/api/v1/vendor/quote-requests/{token}")
@RequiredArgsConstructor
public class PublicQuoteRequestController {

    private final ProcurementService procurementService;

    @GetMapping
    public ResponseEntity<ApiResponse<ProcurementService.PublicQuoteRequest>> get(
        @PathVariable String token
    ) {
        return ResponseEntity.ok(ApiResponse.success(procurementService.getQuoteRequest(token)));
    }

    @PostMapping("/proposal")
    public ResponseEntity<ApiResponse<Void>> submit(
        @PathVariable String token,
        @Valid @RequestBody SubmitQuoteRequest request
    ) {
        procurementService.submitQuoteRequest(token, new ProcurementService.RecordProposalCommand(
            request.amount(), request.currency(), request.deliverySummary(),
            request.terms(), request.validUntil()));
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @PostMapping("/decline")
    public ResponseEntity<ApiResponse<Void>> decline(
        @PathVariable String token,
        @RequestBody(required = false) DeclineRequest request
    ) {
        procurementService.declineQuoteRequest(token, request == null ? null : request.note());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    public record SubmitQuoteRequest(
        @NotNull BigDecimal amount,
        @NotBlank String currency,
        @NotBlank String deliverySummary,
        String terms,
        LocalDate validUntil
    ) {}

    public record DeclineRequest(String note) {}
}
