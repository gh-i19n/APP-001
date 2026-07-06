package org.i19n.eventorch.modules.event.intake.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.intake.application.review.BriefUnderstandingReviewService;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefUnderstandingDecisionRequest;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/public/brief-understanding-review")
@RequiredArgsConstructor
public class BriefUnderstandingReviewController {

    private final BriefUnderstandingReviewService reviewService;

    @GetMapping("/{token}")
    public ResponseEntity<ApiResponse<BriefUnderstandingReviewService.ReviewData>> getReview(
        @PathVariable String token
    ) {
        return ResponseEntity.ok(ApiResponse.success(reviewService.getReviewData(token)));
    }

    @PostMapping("/{token}/decision")
    public ResponseEntity<ApiResponse<Void>> submitDecision(
        @PathVariable String token,
        @Valid @RequestBody BriefUnderstandingDecisionRequest request
    ) {
        reviewService.submitDecision(
            token,
            request.decision(),
            request.comment(),
            request.answers()
        );
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
