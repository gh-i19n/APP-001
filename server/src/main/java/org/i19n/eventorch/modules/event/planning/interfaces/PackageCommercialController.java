package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.PackageCommercialService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationCommercialMutationResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationCommercialRequests;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Translates package allocation and commercial-ledger HTTP commands into the
 * dedicated financial application service.
 */
@RestController
@RequestMapping("/api/v1/events/{eventId}/coordination/packages/{packageId}/commercial")
@RequiredArgsConstructor
public class PackageCommercialController {

    private final PackageCommercialService commercialService;

    /** Reserves authorised commercial capacity for the package. */
    @PostMapping("/allocations")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_COMMERCIALS')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Allocation>> allocate(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody CoordinationCommercialRequests.CreateAllocation request
    ) {
        var command = new PackageCommercialService.CreateAllocationCommand(
            request.label(), request.fundingTreatment(), request.amount(), request.notes());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            CoordinationCommercialMutationResponse.Allocation.from(
                commercialService.allocate(eventId, packageId, command))));
    }

    /** Revises one planned budget purpose while preserving its linked ledger history. */
    @PutMapping("/allocations/{allocationId}")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_COMMERCIALS')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Allocation>> revise(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID allocationId,
        @Valid @RequestBody CoordinationCommercialRequests.UpdateAllocation request
    ) {
        var command = new PackageCommercialService.UpdateAllocationCommand(
            request.label(), request.fundingTreatment(), request.amount(),
            request.notes(), request.reason());
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Allocation.from(
                commercialService.reviseAllocation(
                    eventId, packageId, allocationId, command))));
    }

    /** Appends one immutable estimate, quote, commitment, invoice, or payment fact. */
    @PostMapping("/ledger")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_COMMERCIALS')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.LedgerEntry>> append(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody CoordinationCommercialRequests.AppendLedgerEntry request
    ) {
        var command = new PackageCommercialService.AppendLedgerEntryCommand(
            request.packageAllocationId(), request.serviceEngagementId(),
            request.parentEntryId(), request.supersedesEntryId(), request.entryType(),
            request.status(), request.amount(), request.currency(), request.reference(),
            request.description(), request.effectiveDate());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            CoordinationCommercialMutationResponse.LedgerEntry.from(
                commercialService.appendEntry(eventId, packageId, command))));
    }

    /** Approves one provider invoice after planner-side matching. */
    @PostMapping("/ledger/{entryId}/approve")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_COMMERCIALS')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.LedgerEntry>> approveInvoice(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID entryId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.LedgerEntry.from(
                commercialService.approveInvoice(eventId, packageId, entryId))));
    }

    /** Rejects a pending invoice with a reason the provider can act on. */
    @PostMapping("/ledger/{entryId}/reject")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_COMMERCIALS')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.LedgerEntry>> rejectInvoice(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID entryId,
        @RequestBody RejectInvoiceRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.LedgerEntry.from(
                commercialService.rejectInvoice(eventId, packageId, entryId, request.reason()))));
    }

    public record RejectInvoiceRequest(String reason) {}
}
