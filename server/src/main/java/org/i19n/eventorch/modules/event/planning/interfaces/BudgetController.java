package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.BudgetService;
import org.i19n.eventorch.modules.event.planning.domain.enums.BudgetStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.planning.BudgetLine;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventBudget;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.BudgetResponse;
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
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/planning/events/{eventId}/budget")
@RequiredArgsConstructor
public class BudgetController {

    private final BudgetService budgetService;

    @GetMapping
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'READ')")
    public ResponseEntity<ApiResponse<BudgetResponse>> getBudget(@PathVariable UUID eventId) {
        BudgetService.BudgetWithLines result = budgetService.getBudget(eventId);
        return ResponseEntity.ok(ApiResponse.success(toResponse(result)));
    }

    @PutMapping
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BudgetResponse>> upsertBudget(
        @PathVariable UUID eventId,
        @RequestBody UpsertBudgetRequest request
    ) {
        budgetService.upsertBudget(eventId, new BudgetService.UpsertBudgetCommand(
            request.totalAmount(), request.currency(), request.status(), request.notes()));
        BudgetService.BudgetWithLines result = budgetService.getBudget(eventId);
        return ResponseEntity.ok(ApiResponse.success(toResponse(result)));
    }

    @PostMapping("/lines")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BudgetResponse.BudgetLineDto>> addLine(
        @PathVariable UUID eventId,
        @RequestBody AddLineRequest request
    ) {
        BudgetLine line = budgetService.addLine(eventId, new BudgetService.AddLineCommand(
            request.label(), request.category(), request.capabilityType(),
            request.workstreamId(), request.allocatedAmount(), request.sortOrder(), request.notes()));
        return ResponseEntity.ok(ApiResponse.success(toLineDto(line)));
    }

    @PutMapping("/lines/{lineId}")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BudgetResponse.BudgetLineDto>> updateLine(
        @PathVariable UUID eventId,
        @PathVariable UUID lineId,
        @RequestBody UpdateLineRequest request
    ) {
        BudgetLine line = budgetService.updateLine(eventId, lineId, new BudgetService.UpdateLineCommand(
            request.label(), request.category(), request.capabilityType(),
            request.workstreamId(), request.allocatedAmount(), request.sortOrder(), request.notes()));
        return ResponseEntity.ok(ApiResponse.success(toLineDto(line)));
    }

    @DeleteMapping("/lines/{lineId}")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<Void>> removeLine(
        @PathVariable UUID eventId,
        @PathVariable UUID lineId
    ) {
        budgetService.removeLine(eventId, lineId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @PutMapping("/services/{serviceId}/budget-line")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<Void>> linkService(
        @PathVariable UUID eventId,
        @PathVariable UUID serviceId,
        @RequestBody LinkServiceRequest request
    ) {
        budgetService.linkService(serviceId, request.budgetLineId());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @DeleteMapping("/services/{serviceId}/budget-line")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<Void>> unlinkService(
        @PathVariable UUID eventId,
        @PathVariable UUID serviceId
    ) {
        budgetService.unlinkService(serviceId);
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    // ── Request records ──────────────────────────────────────────────────────

    public record UpsertBudgetRequest(
        BigDecimal totalAmount,
        String currency,
        BudgetStatus status,
        String notes
    ) {}

    public record AddLineRequest(
        String label,
        String category,
        EventCapability capabilityType,
        UUID workstreamId,
        BigDecimal allocatedAmount,
        int sortOrder,
        String notes
    ) {}

    public record UpdateLineRequest(
        String label,
        String category,
        EventCapability capabilityType,
        UUID workstreamId,
        BigDecimal allocatedAmount,
        int sortOrder,
        String notes
    ) {}

    public record LinkServiceRequest(UUID budgetLineId) {}

    // ── Mappers ──────────────────────────────────────────────────────────────

    private BudgetResponse toResponse(BudgetService.BudgetWithLines result) {
        EventBudget b = result.budget();
        List<BudgetLine> lines = result.lines();
        BigDecimal allocatedTotal = lines.stream()
            .map(BudgetLine::getAllocatedAmount)
            .reduce(BigDecimal.ZERO, BigDecimal::add);
        BigDecimal unallocated = b.getTotalAmount() != null
            ? b.getTotalAmount().subtract(allocatedTotal)
            : null;
        return new BudgetResponse(
            b.getId(), b.getEventId(), b.getTotalAmount(), b.getCurrency(),
            b.getStatus(), b.getNotes(), allocatedTotal, unallocated,
            lines.stream().map(this::toLineDto).toList(),
            b.getCreatedAt(), b.getUpdatedAt()
        );
    }

    private BudgetResponse.BudgetLineDto toLineDto(BudgetLine l) {
        return new BudgetResponse.BudgetLineDto(
            l.getId(), l.getLabel(), l.getCategory(), l.getCapabilityType(),
            l.getWorkstreamId(), l.getAllocatedAmount(), l.getSortOrder(),
            l.getNotes(), l.getCreatedAt(), l.getUpdatedAt()
        );
    }
}
