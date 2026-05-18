package org.i19n.eventorch.modules.event.interfaces;

import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.plan.PlanEngineService;
import org.i19n.eventorch.modules.event.interfaces.dto.GeneratePlanRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.PlanGenerationResponse;
import org.i19n.eventorch.shared.config.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}/plan-engine")
@RequiredArgsConstructor
public class PlanEngineController {

    private final PlanEngineService planEngineService;

    @Operation(
        summary = "Generate an event service plan",
        description = "Creates missing services and dependencies for an event from deterministic plan templates."
    )
    @PostMapping("/generate")
    public ResponseEntity<ApiResponse<PlanGenerationResponse>> generate(
        @PathVariable UUID eventId,
        @Valid @RequestBody GeneratePlanRequest request
    ) {
        var result = planEngineService.generatePlan(eventId, request.toCommand());
        return ResponseEntity.ok(ApiResponse.success(PlanGenerationResponse.from(result)));
    }
}
