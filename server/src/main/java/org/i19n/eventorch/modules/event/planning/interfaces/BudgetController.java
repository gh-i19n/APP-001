package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.BudgetEstimateBridgeService;
import org.i19n.eventorch.modules.event.planning.application.BudgetService;
import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.BudgetResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PendingEstimateImportResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.SeedFromEstimateResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/planning/events/{eventId}/budget")
@RequiredArgsConstructor
public class BudgetController {

    private final BudgetService budgetService;
    private final BudgetEstimateBridgeService budgetEstimateBridgeService;

    @GetMapping
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'READ')")
    public ResponseEntity<ApiResponse<BudgetResponse>> getBudget(@PathVariable String eventId) {
        return ResponseEntity.ok(ApiResponse.success(
            BudgetResponse.from(budgetService.getBudget(eventId))));
    }

    @PutMapping
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BudgetResponse>> upsertBudget(
        @PathVariable String eventId,
        @RequestBody UpsertBudgetRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(BudgetResponse.from(
            budgetService.upsertBudget(eventId, new BudgetService.UpsertBudgetCommand(
                request.totalAmount(), request.currency(), request.status(),
                request.notes())))));
    }

    @PostMapping("/lines")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BudgetResponse.BudgetLineDto>> addLine(
        @PathVariable String eventId,
        @RequestBody AddLineRequest request
    ) {
        BudgetLine line = budgetService.addLine(eventId, new BudgetService.AddLineCommand(
            request.label(), request.category(), request.capabilityType(),
            request.workstreamId(), request.allocatedAmount(), request.sortOrder(), request.notes()));
        return ResponseEntity.ok(ApiResponse.success(BudgetResponse.fromLine(line)));
    }

    @PutMapping("/lines/{lineId}")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BudgetResponse.BudgetLineDto>> updateLine(
        @PathVariable String eventId,
        @PathVariable UUID lineId,
        @RequestBody UpdateLineRequest request
    ) {
        BudgetLine line = budgetService.updateLine(eventId, lineId, new BudgetService.UpdateLineCommand(
            request.label(), request.category(), request.capabilityType(),
            request.workstreamId(), request.allocatedAmount(), request.sortOrder(), request.notes()));
        return ResponseEntity.ok(ApiResponse.success(BudgetResponse.fromLine(line)));
    }

    @PostMapping("/lines/seed-from-estimate")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<SeedFromEstimateResponse>> seedFromEstimate(
        @PathVariable String eventId
    ) {
        return ResponseEntity.ok(ApiResponse.success(SeedFromEstimateResponse.from(
            budgetEstimateBridgeService.seedLinesFromApprovedEstimate(eventId))));
    }

    /**
     * Lets the Coordination "Import as budget lines" action know whether there
     * is anything left to import, so it can accurately disable/relabel itself
     * instead of staying permanently active after everything has already been
     * imported.
     */
    @GetMapping("/lines/pending-import")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'READ')")
    public ResponseEntity<ApiResponse<PendingEstimateImportResponse>> pendingImport(
        @PathVariable String eventId
    ) {
        return ResponseEntity.ok(ApiResponse.success(PendingEstimateImportResponse.from(
            budgetEstimateBridgeService.previewPendingImports(eventId))));
    }

    @DeleteMapping("/lines/{lineId}")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<Void>> removeLine(
        @PathVariable String eventId,
        @PathVariable UUID lineId
    ) {
        budgetService.removeLine(eventId, lineId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @PutMapping("/services/{serviceId}/budget-line")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<Void>> linkService(
        @PathVariable String eventId,
        @PathVariable UUID serviceId,
        @RequestBody LinkServiceRequest request
    ) {
        budgetService.linkService(eventId, serviceId, request.budgetLineId());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @DeleteMapping("/services/{serviceId}/budget-line")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<Void>> unlinkService(
        @PathVariable String eventId,
        @PathVariable UUID serviceId
    ) {
        budgetService.unlinkService(eventId, serviceId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    // ── Request records ──────────────────────────────────────────────────────

    public record UpsertBudgetRequest(
        BigDecimal totalAmount,
        String currency,
        BudgetStatus status,
        String notes
    ) {}

    // sortOrder is a boxed Integer on purpose: Jackson 3 rejects a request
    // body that omits a primitive field, and the UI legitimately omits
    // sortOrder (add = append, update = keep current).
    public record AddLineRequest(
        String label,
        String category,
        EventCapability capabilityType,
        UUID workstreamId,
        BigDecimal allocatedAmount,
        Integer sortOrder,
        String notes
    ) {}

    public record UpdateLineRequest(
        String label,
        String category,
        EventCapability capabilityType,
        UUID workstreamId,
        BigDecimal allocatedAmount,
        Integer sortOrder,
        String notes
    ) {}

    public record LinkServiceRequest(UUID budgetLineId) {}

}
