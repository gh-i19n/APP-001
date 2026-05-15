package org.i19n.eventorch.modules.event.interfaces;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.BlueprintReviewService;
import org.i19n.eventorch.shared.config.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.time.Instant;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}/review")
@RequiredArgsConstructor
public class BlueprintReviewController {

    private final BlueprintReviewService reviewService;

    public record UpdateReviewItemRequest(
        @NotBlank String detail,
        boolean passed
    ) {
    }

    public record ReviewItemResponse(
        UUID id,
        String label,
        boolean passed,
        String detail,
        int displayOrder,
        Instant checkedAt
    ) {
        static ReviewItemResponse from(org.i19n.eventorch.modules.event.domain.BlueprintReviewItem item) {
            return new ReviewItemResponse(
                item.getId(),
                item.getLabel(),
                item.isPassed(),
                item.getDetail(),
                item.getDisplayOrder(),
                item.getCheckedAt()
            );
        }
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<ReviewItemResponse>>> getReviewItems(@PathVariable UUID eventId) {
        var items = reviewService.getOrCreateReviewItems(eventId);
        var responses = items.stream().map(ReviewItemResponse::from).toList();
        return ResponseEntity.ok(ApiResponse.success(responses));
    }

    @PatchMapping("/{itemId}")
    public ResponseEntity<ApiResponse<ReviewItemResponse>> updateReviewItem(
        @PathVariable UUID eventId,
        @PathVariable UUID itemId,
        @Valid @RequestBody UpdateReviewItemRequest request
                                                                           ) {
        var item = reviewService.updateReviewItem(eventId, itemId, request.passed(), request.detail());
        return ResponseEntity.ok(ApiResponse.success(ReviewItemResponse.from(item)));
    }
}
