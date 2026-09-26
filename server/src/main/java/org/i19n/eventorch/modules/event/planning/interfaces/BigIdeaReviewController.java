package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.review.BigIdeaReviewService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.BigIdeaDecisionRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.BigIdeaResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.Map;

@RestController
@RequestMapping("/api/v1/public/big-idea-review")
@RequiredArgsConstructor
public class BigIdeaReviewController {

    private final BigIdeaReviewService reviewService;

    @GetMapping("/{token}")
    public ResponseEntity<ApiResponse<Map<String, Object>>> getReview(@PathVariable String token) {
        BigIdeaReviewService.ReviewData data = reviewService.getReviewData(token);
        Map<String, Object> body = Map.of(
            "eventName",    data.eventName() != null ? data.eventName() : "",
            "bigIdea",      data.bigIdea() != null ? BigIdeaResponse.from(data.bigIdea()) : Map.of(),
            "tokenStatus",  data.tokenStatus(),
            "clientComment", data.clientComment() != null ? data.clientComment() : "",
            "expired",      data.expired(),
            "superseded",   data.superseded()
        );
        return ResponseEntity.ok(ApiResponse.success(body));
    }

    @GetMapping("/{token}/export")
    public ResponseEntity<byte[]> exportReview(
        @PathVariable String token,
        @RequestParam(defaultValue = "pdf") String format
    ) {
        BigIdeaReviewService.ReviewExport export = reviewService.exportReview(token, format);
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(export.contentType()))
            .header(
                HttpHeaders.CONTENT_DISPOSITION,
                "attachment; filename=\"" + export.filename() + "\""
            )
            .body(export.content());
    }

    @PostMapping("/{token}/decision")
    public ResponseEntity<ApiResponse<Void>> submitDecision(
        @PathVariable String token,
        @Valid @RequestBody BigIdeaDecisionRequest request
    ) {
        reviewService.submitDecision(token, request.decision(), request.comment());
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
