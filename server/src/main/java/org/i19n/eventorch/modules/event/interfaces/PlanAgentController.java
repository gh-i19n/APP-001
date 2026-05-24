package org.i19n.eventorch.modules.event.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentResponse;
import org.i19n.eventorch.modules.event.application.plan.PlanAgentService;
import org.i19n.eventorch.modules.event.interfaces.dto.ContinuePlanAgentRequest;
import org.i19n.eventorch.shared.dto.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/plan-agent")
@RequiredArgsConstructor
public class PlanAgentController {

    private final PlanAgentService planAgentService;

    @PostMapping("/continue")
    public ResponseEntity<ApiResponse<PlanAgentResponse>> continuePlanning(
        @Valid @RequestBody ContinuePlanAgentRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            planAgentService.continuePlanning(request.message(), request.draft())
        ));
    }
}
