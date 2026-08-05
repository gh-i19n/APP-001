package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.ConceptInternalReviewService;
import org.i19n.eventorch.modules.event.planning.application.EventIdResolver;
import org.i19n.eventorch.modules.event.planning.domain.planning.ConceptInternalReview;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ConceptInternalReviewResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/planning/events/{eventId}/concept-review")
@RequiredArgsConstructor
public class ConceptReviewController {

    private final ConceptInternalReviewService reviewService;
    private final EventIdResolver eventIdResolver;
    private final TenantContext tenantContext;

    @GetMapping
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<ConceptInternalReviewResponse>> latest(@PathVariable String eventId) {
        ConceptInternalReview review = reviewService.latestForEvent(eventIdResolver.resolve(eventId));
        return ResponseEntity.ok(ApiResponse.success(review == null ? null
            : ConceptInternalReviewResponse.from(review, reviewService.isCurrent(review))));
    }

    @PostMapping
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<ConceptInternalReviewResponse>> request(
        @PathVariable String eventId,
        @RequestBody RequestReviewRequest request
    ) {
        ConceptInternalReview review = reviewService.request(
            eventIdResolver.resolve(eventId), tenantContext.getUserId(), request.reviewerId());
        return ResponseEntity.ok(ApiResponse.success(
            ConceptInternalReviewResponse.from(review, reviewService.isCurrent(review))));
    }

    @PostMapping("/{reviewId}/decide")
    @PreAuthorize("@eventPerms.canDecideConceptReview(#reviewId)")
    public ResponseEntity<ApiResponse<ConceptInternalReviewResponse>> decide(
        @PathVariable String eventId,
        @PathVariable UUID reviewId,
        @RequestBody DecideReviewRequest request
    ) {
        UUID resolvedEventId = eventIdResolver.resolve(eventId);
        ConceptInternalReview review = reviewService.decide(
            resolvedEventId, reviewId, tenantContext.getUserId(), request.decision(), request.comment());
        return ResponseEntity.ok(ApiResponse.success(
            ConceptInternalReviewResponse.from(review, reviewService.isCurrent(review))));
    }

    public record RequestReviewRequest(UUID reviewerId) {}

    public record DecideReviewRequest(String decision, String comment) {}
}
