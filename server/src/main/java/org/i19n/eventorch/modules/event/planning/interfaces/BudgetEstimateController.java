package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.BudgetEstimateService;
import org.i19n.eventorch.modules.event.planning.application.EventIdResolver;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BudgetEstimateDraft;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.enums.UncataloguedResolution;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.BudgetEstimateResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.math.BigDecimal;

/**
 * The budget estimate engine lives with all other budget concerns under the
 * shared budget path. Parses the request, resolves the event, delegates to
 * {@link BudgetEstimateService}, and maps the result to a response DTO.
 */
@RestController
@RequestMapping("/api/v1/planning/events/{eventId}/budget/estimate")
@RequiredArgsConstructor
public class BudgetEstimateController {

    private final BudgetEstimateService budgetEstimateService;
    private final EventIdResolver eventIdResolver;
    private final TenantContext tenantContext;

    @GetMapping
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'READ')")
    public ResponseEntity<ApiResponse<BudgetEstimateResponse>> get(@PathVariable String eventId) {
        BudgetEstimateResponse response = budgetEstimateService
            .getEstimate(eventIdResolver.resolve(eventId))
            .map(BudgetEstimateResponse::from)
            .orElse(null);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PostMapping("/generate")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BudgetEstimateResponse>> generate(
        @PathVariable String eventId,
        @RequestBody(required = false) GenerateEstimateRequest request
    ) {
        BigDecimal contingencyRate = request != null ? request.contingencyRate() : null;
        return ResponseEntity.ok(ApiResponse.success(BudgetEstimateResponse.from(
            budgetEstimateService.generateEstimate(
                eventIdResolver.resolve(eventId), tenantContext.getUserId(), contingencyRate))));
    }

    /** Contingency is planner-chosen per generation (see {@code ContingencyCalculator}); omit to reuse the estimate's prior rate, or the default on first generation. */
    public record GenerateEstimateRequest(BigDecimal contingencyRate) {}

    /**
     * Turns one piece of scope the catalog had no service for into a budget
     * line of its own, by giving it a cost heading. Until every item is
     * resolved the estimate cannot be accepted.
     */
    @PostMapping("/uncatalogued/{itemId}/resolve")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BudgetEstimateResponse>> resolveUncatalogued(
        @PathVariable String eventId,
        @PathVariable String itemId,
        @RequestBody ResolveUncataloguedRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(BudgetEstimateResponse.from(
            budgetEstimateService.resolveUncatalogued(
                eventIdResolver.resolve(eventId), itemId, request.resolution(),
                request.oneOffWorkstream(), request.oneOffCapability()))));
    }

    /**
     * How the planner disposed of one uncatalogued item: which chart-of-accounts
     * heading its money reports under. {@code oneOffWorkstream} is legacy and
     * optional — older clients sent a lane and let the server derive the heading
     * from it, which is still honoured, but the heading is what the budget keeps.
     * There is no "fund it from another service" field — that merged two distinct
     * services into one budget line, see {@link UncataloguedResolution#MAPPED}.
     */
    public record ResolveUncataloguedRequest(
        UncataloguedResolution resolution,
        String oneOffWorkstream,
        EventCapability oneOffCapability
    ) {}

    @PutMapping
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BudgetEstimateResponse>> update(
        @PathVariable String eventId,
        @RequestBody BudgetEstimateDraft draft
    ) {
        return ResponseEntity.ok(ApiResponse.success(BudgetEstimateResponse.from(
            budgetEstimateService.updateDraft(eventIdResolver.resolve(eventId), draft))));
    }

    @PostMapping("/approve")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BudgetEstimateResponse>> approve(@PathVariable String eventId) {
        return ResponseEntity.ok(ApiResponse.success(BudgetEstimateResponse.from(
            budgetEstimateService.approveEstimate(
                eventIdResolver.resolve(eventId), tenantContext.getUserId()))));
    }
}
