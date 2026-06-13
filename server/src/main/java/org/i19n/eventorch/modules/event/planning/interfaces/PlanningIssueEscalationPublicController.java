package org.i19n.eventorch.modules.event.planning.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.review.PlanningIssueEscalationService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.EscalationAnswerRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningIssueEscalationPublicData;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningIssueResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/public/escalations")
@RequiredArgsConstructor
public class PlanningIssueEscalationPublicController {

    private final PlanningIssueEscalationService escalationService;

    @GetMapping("/{token}")
    public ResponseEntity<ApiResponse<PlanningIssueEscalationPublicData>> getPublicData(
        @PathVariable String token
    ) {
        return ResponseEntity.ok(ApiResponse.success(escalationService.getPublicData(token)));
    }

    @PostMapping("/{token}/answer")
    public ResponseEntity<ApiResponse<PlanningIssueResponse>> submitAnswer(
        @PathVariable String token,
        @RequestBody EscalationAnswerRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(escalationService.submitAnswer(token, request.answer())));
    }
}
