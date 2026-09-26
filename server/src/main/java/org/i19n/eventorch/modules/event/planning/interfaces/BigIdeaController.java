package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.BigIdeaGenerationService;
import org.i19n.eventorch.modules.event.planning.application.extraction.export.BigIdeaExportService;
import org.i19n.eventorch.modules.event.planning.application.review.BigIdeaReviewService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.BigIdeaResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.BigIdeaReviewLinkResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.BigIdeaReviewStatusResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CreateReviewLinkRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PatchBigIdeaDraftRequest;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/planning/plans/{planId}/big-idea")
@RequiredArgsConstructor
public class BigIdeaController {

    private final BigIdeaGenerationService bigIdeaGenerationService;
    private final BigIdeaExportService bigIdeaExportService;
    private final BigIdeaReviewService bigIdeaReviewService;
    private final TenantContext tenantContext;

    @PostMapping("/generate")
    @PreAuthorize("@eventPerms.canByPlanAction(#planId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<BigIdeaResponse>> generateBigIdea(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(BigIdeaResponse.from(bigIdeaGenerationService.generateBigIdea(planId))));
    }

    @GetMapping
    @PreAuthorize("@eventPerms.canByPlanAction(#planId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<BigIdeaResponse>> getBigIdea(@PathVariable UUID planId) {
        var bigIdea = bigIdeaGenerationService.getBigIdea(planId);
        if (bigIdea == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(ApiResponse.success(BigIdeaResponse.from(bigIdea)));
    }

    @PostMapping("/sections/{sectionKey}/regenerate")
    @PreAuthorize("@eventPerms.canByPlanAction(#planId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<BigIdeaResponse>> regenerateBigIdeaSection(
        @PathVariable UUID planId, @PathVariable String sectionKey
    ) {
        return ResponseEntity.ok(ApiResponse.success(BigIdeaResponse.from(bigIdeaGenerationService.regenerateSection(planId, sectionKey))));
    }

    @PostMapping("/approve")
    @PreAuthorize("@eventPerms.canByPlanAction(#planId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<BigIdeaResponse>> approveBigIdea(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(BigIdeaResponse.from(bigIdeaGenerationService.approveBigIdea(planId, tenantContext.getUserId()))));
    }

    @PatchMapping("/draft")
    @PreAuthorize("@eventPerms.canByPlanAction(#planId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<BigIdeaResponse>> patchBigIdeaDraft(
        @PathVariable UUID planId,
        @Valid @RequestBody PatchBigIdeaDraftRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            BigIdeaResponse.from(bigIdeaGenerationService.patchDraft(planId, request.fields()))));
    }

    @GetMapping("/export")
    @PreAuthorize("@eventPerms.canByPlanAction(#planId, 'VIEW_EVENT')")
    public ResponseEntity<byte[]> exportBigIdea(
        @PathVariable UUID planId, @RequestParam(defaultValue = "pdf") String format
    ) {
        byte[] content = bigIdeaExportService.export(planId, format);
        String contentType = "docx".equalsIgnoreCase(format)
            ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            : "application/pdf";
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(contentType))
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + bigIdeaExportService.getFilename(planId, format) + "\"")
            .body(content);
    }

    @PostMapping("/review-link")
    @PreAuthorize("@eventPerms.canByPlanAction(#planId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<BigIdeaReviewLinkResponse>> createReviewLink(
        @PathVariable UUID planId, @Valid @RequestBody CreateReviewLinkRequest request
    ) {
        var result = bigIdeaReviewService.createAndSend(
            planId, tenantContext.getOrganizationId(), tenantContext.getUserId(), request.clientEmails());
        return ResponseEntity.ok(ApiResponse.success(
            new BigIdeaReviewLinkResponse(result.batchId(), result.sentCount(), result.failedRecipients())));
    }

    @PostMapping("/review-link/{batchId}/retry")
    @PreAuthorize("@eventPerms.canByPlanAction(#planId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<BigIdeaReviewLinkResponse>> retryReviewDelivery(
        @PathVariable UUID planId, @PathVariable UUID batchId,
        @Valid @RequestBody CreateReviewLinkRequest request
    ) {
        var result = bigIdeaReviewService.retryFailedDelivery(planId, tenantContext.getOrganizationId(),
            tenantContext.getUserId(), batchId, request.clientEmails());
        return ResponseEntity.ok(ApiResponse.success(
            new BigIdeaReviewLinkResponse(result.batchId(), result.sentCount(), result.failedRecipients())));
    }

    @GetMapping("/review-status")
    @PreAuthorize("@eventPerms.canByPlanAction(#planId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<BigIdeaReviewStatusResponse>> getReviewStatus(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(bigIdeaReviewService.getReviewStatus(planId, tenantContext.getOrganizationId())));
    }
}
