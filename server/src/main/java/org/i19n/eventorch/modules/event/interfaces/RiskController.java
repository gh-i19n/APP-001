package org.i19n.eventorch.modules.event.interfaces;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.RiskAssessmentService;
import org.i19n.eventorch.shared.config.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}/risks")
@RequiredArgsConstructor
public class RiskController {

    private final RiskAssessmentService riskAssessmentService;

    public record RiskResponse(
        UUID id,
        String category,
        String description,
        String severity,
        List<UUID> relatedServiceIds,
        String suggestedAction
    ) {}

    @GetMapping
    public ResponseEntity<ApiResponse<List<RiskResponse>>> getRisks(@PathVariable UUID eventId) {
        var risks = riskAssessmentService.assessRisks(eventId);
        var responses = risks.stream()
            .map(r -> new RiskResponse(r.id(), r.category(), r.description(), r.severity(), r.relatedServiceIds(), r.suggestedAction()))
            .toList();
        return ResponseEntity.ok(ApiResponse.success(responses));
    }
}
