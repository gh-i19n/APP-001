package org.i19n.eventorch.modules.event.interfaces;

import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.plan.PlanEngineService;
import org.i19n.eventorch.modules.event.application.plan.PlanFallbackInterpreter;
import org.i19n.eventorch.modules.event.application.plan.PlanProposalService;
import org.i19n.eventorch.modules.event.application.plan.model.BriefInterpretation;
import org.i19n.eventorch.modules.event.application.plan.model.PlanProposal;
import org.i19n.eventorch.modules.event.interfaces.dto.GeneratePlanRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.PlanGenerationResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.ProposePlanRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.ProposePlanResponse;
import org.i19n.eventorch.shared.dto.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}/plan-engine")
@RequiredArgsConstructor
public class PlanEngineController {

    private final PlanEngineService planEngineService;
    private final PlanProposalService planProposalService;
    private final PlanFallbackInterpreter fallbackInterpreter;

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

    @Operation(
        summary = "Generate a plan proposal from a brief",
        description = "Uses AI to extract brief data, propose services/dependencies/risks, "
            + "validates the result, and persists. Returns validation errors if any."
    )
    @PostMapping("/propose")
    public ResponseEntity<ApiResponse<ProposePlanResponse>> propose(
        @PathVariable UUID eventId,
        @Valid @RequestBody ProposePlanRequest request
    ) {
        var fallback = fallbackInterpreter.interpret(request.brief()).withDefaults();
        var fields = fallback.extractedFields();
        BriefInterpretation briefData = new BriefInterpretation(
            null,
            fields.eventType(),
            fields.eventDate() != null ? fields.eventDate() : null,
            null,
            fields.location(),
            null,
            fields.attendeeCount(),
            fields.planningBudget(),
            null,
            request.brief(),
            List.of(), List.of(), fields.customServices(),
            request.brief()
        ).withDefaults();
        PlanProposal proposal = planProposalService.generateFromBrief(eventId, request.brief(), briefData);
        return ResponseEntity.ok(ApiResponse.success(ProposePlanResponse.from(proposal)));
    }
}
