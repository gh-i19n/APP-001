package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.ObjectivePrioritiesService;
import org.i19n.eventorch.modules.event.planning.application.PlanAudienceService;
import org.i19n.eventorch.modules.event.planning.application.PlanObjectiveService;
import org.i19n.eventorch.modules.event.planning.application.PlanReadinessQueryService;
import org.i19n.eventorch.modules.event.planning.application.EventFieldMetadataQueryService;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.intake.application.BriefAnalysisService;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/planning/plans")
@RequiredArgsConstructor
public class PlanIntelligenceController {

    private final PlanObjectiveService planObjectiveService;
    private final ObjectivePrioritiesService objectivePrioritiesService;
    private final PlanAudienceService planAudienceService;
    private final PlanReadinessQueryService planReadinessQueryService;
    private final EventFieldMetadataQueryService fieldMetadataQueryService;
    private final BriefAnalysisService briefAnalysisService;
    private final EventService eventService;
    private final TenantContext tenantContext;

    @GetMapping("/{planId}/normalization")
    public ResponseEntity<ApiResponse<CorporateEventNormalization>> getNormalization(@PathVariable UUID planId) {
        CorporateEventNormalization result = briefAnalysisService.getNormalization(planId);
        return ResponseEntity.ok(ApiResponse.success(result != null ? result : CorporateEventNormalization.empty()));
    }

    @GetMapping("/{planId}/readiness")
    public ResponseEntity<ApiResponse<PlanningPlanGeneration.ReadinessScoresDef>> getReadiness(@PathVariable UUID planId) {
        PlanReadinessQueryService.ReadinessScores scores = planReadinessQueryService.getReadiness(planId);
        if (scores == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(ApiResponse.success(new PlanningPlanGeneration.ReadinessScoresDef(
            new PlanningPlanGeneration.PhaseScoreDef(scores.planning().score(), scores.planning().label(), List.of()),
            new PlanningPlanGeneration.PhaseScoreDef(scores.coordination().score(), scores.coordination().label(), List.of()),
            new PlanningPlanGeneration.PhaseScoreDef(scores.execution().score(), scores.execution().label(), List.of())
        )));
    }

    @GetMapping("/{planId}/objectives")
    public ResponseEntity<ApiResponse<List<PlanObjectiveService.ObjectiveDto>>> getObjectives(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(planObjectiveService.getObjectives(planId)));
    }

    @PutMapping("/{planId}/objectives")
    @PreAuthorize("@eventPerms.canByPlanAction(#planId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<List<PlanObjectiveService.ObjectiveDto>>> saveObjectives(
        @PathVariable UUID planId, @Valid @RequestBody List<PlanObjectiveService.ObjectiveDto> items
    ) {
        return ResponseEntity.ok(ApiResponse.success(planObjectiveService.saveObjectives(planId, items)));
    }

    @GetMapping("/{planId}/objectives/draft")
    public ResponseEntity<ApiResponse<ObjectivePrioritiesService.DraftDto>> getObjectivesDraft(
        @PathVariable UUID planId
    ) {
        return objectivePrioritiesService.getPendingDraft(planId)
            .map(draft -> ResponseEntity.ok(ApiResponse.success(draft)))
            .orElseGet(() -> ResponseEntity.notFound().build());
    }

    @PostMapping("/{planId}/objectives/draft/apply")
    @PreAuthorize("@eventPerms.canByPlanAction(#planId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<List<PlanObjectiveService.ObjectiveDto>>> applyObjectivesDraft(
        @PathVariable UUID planId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            objectivePrioritiesService.applyDraft(planId, tenantContext.getUserId())));
    }

    @PostMapping("/{planId}/objectives/draft/dismiss")
    @PreAuthorize("@eventPerms.canByPlanAction(#planId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<Void>> dismissObjectivesDraft(@PathVariable UUID planId) {
        objectivePrioritiesService.dismissDraft(planId, tenantContext.getUserId());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @GetMapping("/{planId}/audience")
    public ResponseEntity<ApiResponse<PlanAudienceService.AudienceDto>> getAudience(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(planAudienceService.getAudience(planId)));
    }

    @PatchMapping("/{planId}/audience")
    @PreAuthorize("@eventPerms.canByPlanAction(#planId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<PlanAudienceService.AudienceDto>> updateAudience(
        @PathVariable UUID planId, @RequestBody PlanAudienceService.AudienceDto request
    ) {
        return ResponseEntity.ok(ApiResponse.success(planAudienceService.updateAudience(planId, request)));
    }

    @GetMapping("/events/{eventId}/field-metadata")
    public ResponseEntity<ApiResponse<List<EventFieldMetadataQueryService.FieldMetadataDto>>> getFieldMetadata(
        @PathVariable String eventId
    ) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        if (event == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(ApiResponse.success(fieldMetadataQueryService.getFieldMetadata(event.getId())));
    }
}
