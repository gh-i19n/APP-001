package org.i19n.eventorch.modules.event.planning.interfaces;

import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.EventChangeService;
import org.i19n.eventorch.modules.event.planning.application.EventImpactService;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.application.extraction.PlanImpactAnalyzer;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/planning/plans")
@RequiredArgsConstructor
public class EventImpactController {

    private final EventImpactService eventImpactService;
    private final EventChangeService eventChangeService;
    private final EventService eventService;

    public record PlanImpactPreviewDto(UUID previewId, PlanImpactAnalyzer.ImpactPreview preview) {
    }

    public record ApplyChangesRequest(Map<String, Object> changedFields, UUID batchId, UUID previewId) {
    }

    @Operation(summary = "Preview cascading downstream effects before applying event field changes")
    @PostMapping("/events/{eventId}/preview-impact")
    public ResponseEntity<ApiResponse<PlanImpactPreviewDto>> previewImpact(
            @PathVariable String eventId,
            @RequestBody Map<String, Object> body) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        if (event == null)
            return ResponseEntity.notFound().build();

        @SuppressWarnings("unchecked")
        Map<String, Object> changedFields = (Map<String, Object>) body.get("changedFields");
        if (changedFields == null || changedFields.isEmpty()) {
            return ResponseEntity.badRequest().body(ApiResponse.error("No changedFields provided."));
        }

        PlanImpactAnalyzer.ImpactPreview preview = eventImpactService.previewImpact(event.getId(), changedFields);
        return ResponseEntity.ok(ApiResponse.success(new PlanImpactPreviewDto(UUID.randomUUID(), preview)));
    }

    @Operation(summary = "Blast radius for an unresolved clarification question")
    @GetMapping("/events/{eventId}/issues/{issueId}/blast-radius")
    public ResponseEntity<ApiResponse<PlanImpactPreviewDto>> issueBlastRadius(
            @PathVariable String eventId,
            @PathVariable UUID issueId) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        if (event == null)
            return ResponseEntity.notFound().build();
        PlanImpactAnalyzer.ImpactPreview preview = eventImpactService.blastRadiusForIssue(event.getId(), issueId);
        return ResponseEntity.ok(ApiResponse.success(new PlanImpactPreviewDto(null, preview)));
    }

    @Operation(summary = "Apply event field changes and cascade service status to NEEDS_REVIEW")
    @PostMapping("/events/{eventId}/apply-changes")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse>> applyChanges(
            @PathVariable String eventId,
            @RequestBody ApplyChangesRequest request) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        if (event == null)
            return ResponseEntity.notFound().build();
        PlanningDashboardSnapshotResponse snapshot = eventChangeService.applyChanges(event.getId(),
                request.changedFields());
        return ResponseEntity.ok(ApiResponse.success(snapshot));
    }

    @Operation(summary = "Revert all patches from a batch")
    @PostMapping("/events/{eventId}/revert-changes")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse>> revertChanges(
            @PathVariable String eventId,
            @RequestBody Map<String, Object> body) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        if (event == null)
            return ResponseEntity.notFound().build();

        String batchIdStr = (String) body.get("batchId");
        if (batchIdStr == null) {
            return ResponseEntity.badRequest().body(ApiResponse.error("batchId is required."));
        }

        PlanningDashboardSnapshotResponse snapshot = eventChangeService.revertChanges(event.getId(),
                UUID.fromString(batchIdStr));
        return ResponseEntity.ok(ApiResponse.success(snapshot));
    }
}
