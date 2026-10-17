package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.EventRiskAnalysisService;
import org.i19n.eventorch.modules.event.planning.application.EventRiskService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.EventRiskRequests;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.EventRiskResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}/risks")
@RequiredArgsConstructor
public class EventRiskController {
    private final EventRiskService risks;
    private final EventRiskAnalysisService analysis;

    @GetMapping
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<List<EventRiskResponse>>> list(@PathVariable String eventId) {
        return ResponseEntity.ok(ApiResponse.success(risks.list(eventId)));
    }

    @PostMapping("/analyze")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_RISKS')")
    public ResponseEntity<ApiResponse<List<EventRiskResponse>>> analyze(@PathVariable String eventId) {
        analysis.analyze(eventId);
        return list(eventId);
    }

    @PostMapping("/analyze-ai")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_RISKS')")
    public ResponseEntity<ApiResponse<List<EventRiskResponse>>> analyzeAi(@PathVariable String eventId) {
        analysis.analyzeAi(eventId);
        return list(eventId);
    }

    @PostMapping("/headlines")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_RISKS')")
    public ResponseEntity<ApiResponse<List<EventRiskResponse>>> refreshHeadlines(@PathVariable String eventId) {
        analysis.refreshHeadlines(eventId);
        return list(eventId);
    }

    @PostMapping
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_RISKS')")
    public ResponseEntity<ApiResponse<EventRiskResponse>> create(@PathVariable String eventId,
            @Valid @RequestBody EventRiskRequests.Create request) {
        return ResponseEntity.ok(ApiResponse.success(risks.create(eventId, request)));
    }

    @PatchMapping("/{riskId}")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_RISKS')")
    public ResponseEntity<ApiResponse<EventRiskResponse>> update(@PathVariable String eventId,
            @PathVariable UUID riskId, @Valid @RequestBody EventRiskRequests.Update request) {
        return ResponseEntity.ok(ApiResponse.success(risks.update(eventId, riskId, request)));
    }

    @PatchMapping("/{riskId}/treatment")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<EventRiskResponse>> treatment(@PathVariable String eventId,
            @PathVariable UUID riskId, @Valid @RequestBody EventRiskRequests.Treatment request) {
        return ResponseEntity.ok(ApiResponse.success(risks.updateTreatment(eventId, riskId, request)));
    }

    @PostMapping("/{riskId}/decisions")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_RISKS')")
    public ResponseEntity<ApiResponse<EventRiskResponse>> decide(@PathVariable String eventId,
            @PathVariable UUID riskId, @Valid @RequestBody EventRiskRequests.Decision request) {
        return ResponseEntity.ok(ApiResponse.success(risks.decide(eventId, riskId, request)));
    }
}
