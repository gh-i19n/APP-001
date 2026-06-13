package org.i19n.eventorch.modules.event.planning.interfaces;

import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.EventFieldMetadataQueryService;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.application.BigIdeaGenerationService;
import org.i19n.eventorch.modules.event.intake.application.BriefAnalysisService;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.planning.application.CorporatePlanGenerationService;
import org.i19n.eventorch.modules.event.planning.application.PlanAudienceService;
import org.i19n.eventorch.modules.event.planning.application.PlanObjectiveService;
import org.i19n.eventorch.modules.event.planning.application.PlanReadinessQueryService;
import org.i19n.eventorch.modules.event.planning.application.PlanningDashboardSnapshotService;
import org.i19n.eventorch.modules.event.planning.application.planning.DeliverableService;
import org.i19n.eventorch.modules.event.planning.application.planning.OpenItemConstraintConversionService;
import org.i19n.eventorch.modules.event.planning.application.planning.OpenItemRiskConversionService;
import org.i19n.eventorch.modules.event.planning.application.planning.OpenItemServiceConversionService;
import org.i19n.eventorch.modules.event.planning.application.planning.ServiceTaskService;
import org.i19n.eventorch.modules.event.planning.application.extraction.export.BigIdeaExportService;
import org.i19n.eventorch.modules.event.planning.application.review.BigIdeaReviewService;
import org.i19n.eventorch.modules.event.intake.application.review.BriefUnderstandingReviewService;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.BigIdeaReviewToken;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.intake.domain.planning.*;
import org.i19n.eventorch.modules.event.planning.domain.planning.*;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.BigIdeaResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.BigIdeaReviewLinkResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.BigIdeaReviewStatusResponse;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefUnderstandingResponse;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefUnderstandingReviewStatusResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CreateReviewLinkRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PatchBigIdeaDraftRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PatchUobSectionRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CorporateEventPlanResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CreatePlanningDependencyRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CreateServiceRequirementRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ConvertOpenItemToConstraintRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ConvertOpenItemToRiskRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ConvertOpenItemToServiceRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.OpenItemServiceConversionResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.UpdateServiceRequirementTimingRequest;
import org.i19n.eventorch.shared.TenantContext;
import org.i19n.eventorch.shared.ApiResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/planning/plans")
@RequiredArgsConstructor
public class CorporateEventPlanController {

    private final CorporatePlanGenerationService planGenerationService;
    private final BriefAnalysisService briefAnalysisService;
    private final BriefUnderstandingService briefUnderstandingService;
    private final PlanningDashboardSnapshotService dashboardSnapshotService;
    private final BigIdeaGenerationService bigIdeaGenerationService;
    private final BigIdeaExportService bigIdeaExportService;
    private final BigIdeaReviewService bigIdeaReviewService;
    private final BriefUnderstandingReviewService briefUnderstandingReviewService;
    private final EventService eventService;
    private final OpenItemServiceConversionService openItemServiceConversionService;
    private final OpenItemConstraintConversionService openItemConstraintConversionService;
    private final OpenItemRiskConversionService openItemRiskConversionService;
    private final DeliverableService deliverableService;
    private final ServiceTaskService serviceTaskService;
    private final PlanObjectiveService planObjectiveService;
    private final PlanAudienceService planAudienceService;
    private final PlanReadinessQueryService planReadinessQueryService;
    private final EventFieldMetadataQueryService fieldMetadataQueryService;
    private final TenantContext tenantContext;

    @Operation(summary = "Get generated Planning Phase plan")
    @GetMapping("/{planId}")
    public ResponseEntity<ApiResponse<CorporateEventPlanResponse>> getPlan(@PathVariable UUID planId) {
        CorporateEventPlan plan = planGenerationService.getPlanEntity(planId);
        if (plan == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(ApiResponse.success(CorporateEventPlanResponse.from(plan)));
    }

    @Operation(summary = "Get the current Understanding of the Brief")
    @GetMapping("/{planId}/understanding")
    public ResponseEntity<ApiResponse<BriefUnderstandingResponse>> getBriefUnderstanding(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(briefUnderstandingService.get(planId)));
    }

    @Operation(summary = "Send the Understanding of the Brief to clients for confirmation")
    @PostMapping("/{planId}/understanding/review-link")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<BigIdeaReviewLinkResponse>> createUnderstandingReviewLink(
        @PathVariable UUID planId,
        @Valid @RequestBody CreateReviewLinkRequest request
    ) {
        List<BigIdeaReviewToken> tokens = briefUnderstandingReviewService.createAndSend(
            planId, tenantContext.getOrganizationId(), tenantContext.getUserId(), request.clientEmails());
        return ResponseEntity.ok(ApiResponse.success(
            new BigIdeaReviewLinkResponse(tokens.getFirst().getBatchId(), tokens.size())));
    }

    @Operation(summary = "Patch a section in the draft Understanding of the Brief")
    @PatchMapping("/{planId}/understanding/draft")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BriefUnderstandingResponse>> patchUnderstandingDraftSection(
        @PathVariable UUID planId,
        @Valid @RequestBody PatchUobSectionRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            briefUnderstandingService.patchDraftSection(planId, request.sectionKey(), request.fields())));
    }

    @Operation(summary = "Get the latest client review status for the Understanding of the Brief")
    @GetMapping("/{planId}/understanding/review-status")
    public ResponseEntity<ApiResponse<BriefUnderstandingReviewStatusResponse>> getUnderstandingReviewStatus(
        @PathVariable UUID planId
    ) {
        List<BigIdeaReviewToken> tokens = briefUnderstandingReviewService.getLatestBatch(
            planId, tenantContext.getOrganizationId());
        if (tokens.isEmpty()) return ResponseEntity.ok(ApiResponse.success(null));
        List<BriefUnderstandingReviewStatusResponse.Recipient> recipients = tokens.stream()
            .map(t -> new BriefUnderstandingReviewStatusResponse.Recipient(
                t.getStatus(), t.getClientName(), t.getClientEmail(),
                t.getClientComment(), t.getExpiresAt().toString(), t.isExpired()))
            .toList();
        return ResponseEntity.ok(ApiResponse.success(
            new BriefUnderstandingReviewStatusResponse(tokens.getFirst().getBatchId(), recipients)));
    }

    @Operation(summary = "Initialize or regenerate the executable Planning Phase workspace")
    @PostMapping("/{planId}/generate")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<PlanningPlanGeneration>> generatePlan(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.generatePlan(planId)));
    }

    @Operation(summary = "Get Planning Phase dashboard snapshot")
    @GetMapping("/{planId}/dashboard-snapshot")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse>> getDashboardSnapshot(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(dashboardSnapshotService.getByPlanId(planId)));
    }

    @Operation(summary = "Get Planning Phase dashboard snapshot for an event (UUID or slug)")
    @GetMapping("/events/{eventId}/dashboard-snapshot")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse>> getDashboardSnapshotByEvent(
        @PathVariable String eventId
    ) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        return ResponseEntity.ok(ApiResponse.success(dashboardSnapshotService.getByEventId(event.getId())));
    }

    @Operation(summary = "Return readiness scores for planning, coordination, and execution")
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

    @Operation(summary = "Approve the Planning Phase plan")
    @PostMapping("/{planId}/approve")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<CorporateEventPlanResponse>> approvePlan(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(CorporateEventPlanResponse.from(planGenerationService.approvePlan(planId))));
    }

    @Operation(summary = "Get available catalog services for a workstream (excludes already-added)")
    @GetMapping("/{planId}/catalog/workstream/{workstreamSlug}")
    public ResponseEntity<ApiResponse<org.i19n.eventorch.modules.event.planning.interfaces.dto.WorkstreamCatalogResponse>> getAvailableWorkstreamServices(
        @PathVariable UUID planId, @PathVariable String workstreamSlug
    ) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.getAvailableWorkstreamServices(planId, workstreamSlug)));
    }

    @Operation(summary = "Add a catalog service to a workstream")
    @PostMapping("/{planId}/catalog/workstream/{workstreamSlug}/add/{serviceSlug}")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<ServiceRequirement>> addCatalogService(
        @PathVariable UUID planId, @PathVariable String workstreamSlug, @PathVariable String serviceSlug
    ) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.addCatalogService(planId, workstreamSlug, serviceSlug)));
    }

    @Operation(summary = "Remove a catalog service from a workstream")
    @DeleteMapping("/{planId}/catalog/workstream/{workstreamSlug}/remove/{serviceSlug}")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<Void> removeCatalogService(
        @PathVariable UUID planId, @PathVariable String workstreamSlug, @PathVariable String serviceSlug
    ) {
        planGenerationService.removeCatalogService(planId, workstreamSlug, serviceSlug);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Get workstreams for the plan")
    @GetMapping("/{planId}/workstreams")
    public ResponseEntity<ApiResponse<List<Workstream>>> getWorkstreams(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.getWorkstreams(planId)));
    }

    @Operation(summary = "Update a workstream's name, description, ownerRole, or lead")
    @PatchMapping("/{planId}/workstreams/{workstreamId}")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<Workstream>> updateWorkstream(
        @PathVariable UUID planId, @PathVariable UUID workstreamId, @RequestBody UpdateWorkstreamRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.updateWorkstream(
            planId, workstreamId, request.name(), request.description(), request.ownerRole(), request.leadTeamMemberId())));
    }

    public record UpdateWorkstreamRequest(String name, String description, String ownerRole, UUID leadTeamMemberId) {}

    @Operation(summary = "Archive a workstream. Services are moved to moveToWorkstreamId if provided, otherwise unassigned.")
    @DeleteMapping("/{planId}/workstreams/{workstreamId}")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<Void> archiveWorkstream(
        @PathVariable UUID planId, @PathVariable UUID workstreamId,
        @RequestParam(required = false) UUID moveToWorkstreamId
    ) {
        planGenerationService.archiveWorkstream(planId, workstreamId, moveToWorkstreamId);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Get required services for the plan")
    @GetMapping("/{planId}/services")
    public ResponseEntity<ApiResponse<List<ServiceRequirement>>> getServices(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.getServiceRequirements(planId)));
    }

    @Operation(summary = "Update timing for a service requirement")
    @PatchMapping("/services/{serviceRequirementId}/timing")
    public ResponseEntity<ApiResponse<ServiceRequirement>> updateServiceRequirementTiming(
        @PathVariable UUID serviceRequirementId, @Valid @RequestBody UpdateServiceRequirementTimingRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.updateServiceRequirementTiming(serviceRequirementId, request.timing())));
    }

    @Operation(summary = "Update service requirement fields")
    @PatchMapping("/services/{serviceRequirementId}")
    public ResponseEntity<ApiResponse<ServiceRequirement>> updateServiceRequirement(
        @PathVariable UUID serviceRequirementId, @RequestBody Map<String, Object> fields
    ) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.updateServiceRequirementFields(serviceRequirementId, fields)));
    }

    @Operation(summary = "Add a service requirement to a workstream")
    @PostMapping("/{planId}/services")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<ServiceRequirement>> createServiceRequirement(
        @PathVariable UUID planId, @Valid @RequestBody CreateServiceRequirementRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.createServiceRequirement(
            planId, request.serviceName(), request.workstreamId(), request.priority(),
            request.category(), request.timing(), request.description(), request.ownerRole())));
    }

    @DeleteMapping("/{planId}/services/{serviceId}")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<Void> deleteServiceRequirement(@PathVariable UUID planId, @PathVariable UUID serviceId) {
        planGenerationService.deleteServiceRequirement(planId, serviceId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{planId}/services/{serviceId}/duplicate")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<ServiceRequirement>> duplicateServiceRequirement(
        @PathVariable UUID planId, @PathVariable UUID serviceId
    ) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.duplicateServiceRequirement(planId, serviceId)));
    }

    @Operation(summary = "Convert a resolved open item into a service requirement")
    @PostMapping("/{planId}/open-items/{sourceType}/{sourceId}/convert-to-service")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<OpenItemServiceConversionResponse>> convertOpenItemToService(
        @PathVariable UUID planId, @PathVariable OpenItemServiceConversion.SourceType sourceType,
        @PathVariable UUID sourceId, @RequestBody ConvertOpenItemToServiceRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(openItemServiceConversionService.convert(
            planId, sourceType, sourceId, request, tenantContext.getOrganizationId(), tenantContext.getUserId())));
    }

    @Operation(summary = "Convert a resolved open item into a constraint on an existing service")
    @PostMapping("/{planId}/open-items/{sourceType}/{sourceId}/convert-to-constraint")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<OpenItemServiceConversionResponse>> convertOpenItemToConstraint(
        @PathVariable UUID planId, @PathVariable OpenItemServiceConversion.SourceType sourceType,
        @PathVariable UUID sourceId, @RequestBody ConvertOpenItemToConstraintRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(openItemConstraintConversionService.convert(
            planId, sourceType, sourceId, request, tenantContext.getOrganizationId(), tenantContext.getUserId())));
    }

    @Operation(summary = "Convert a resolved open item into a risk in the risk graph")
    @PostMapping("/{planId}/open-items/{sourceType}/{sourceId}/convert-to-risk")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<OpenItemServiceConversionResponse>> convertOpenItemToRisk(
        @PathVariable UUID planId, @PathVariable OpenItemServiceConversion.SourceType sourceType,
        @PathVariable UUID sourceId, @RequestBody ConvertOpenItemToRiskRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(openItemRiskConversionService.convert(
            planId, sourceType, sourceId, request, tenantContext.getOrganizationId(), tenantContext.getUserId())));
    }

    @Operation(summary = "List open items already converted to service requirements")
    @GetMapping("/{planId}/open-item-service-conversions")
    public ResponseEntity<ApiResponse<List<OpenItemServiceConversionResponse>>> listOpenItemServiceConversions(
        @PathVariable UUID planId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            openItemServiceConversionService.list(planId, tenantContext.getOrganizationId())));
    }

    @Operation(summary = "Get dependency edges for the plan")
    @GetMapping("/{planId}/dependencies")
    public ResponseEntity<ApiResponse<List<DependencyEdge>>> getDependencies(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.getDependencyEdges(planId)));
    }

    @Operation(summary = "Create a planning dependency edge")
    @PostMapping("/{planId}/dependencies")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<DependencyEdge>> createDependency(
        @PathVariable UUID planId, @Valid @RequestBody CreatePlanningDependencyRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.createDependencyEdge(
            planId, request.upstreamServiceId(), request.downstreamServiceId(),
            request.dependencyType(), request.isBlocking(), request.critical(), request.reason())));
    }

    @Operation(summary = "Delete a planning dependency edge")
    @DeleteMapping("/{planId}/dependencies/{dependencyId}")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<Void>> deleteDependency(@PathVariable UUID planId, @PathVariable UUID dependencyId) {
        planGenerationService.deleteDependencyEdge(planId, dependencyId);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Get risk items for the plan")
    @GetMapping("/{planId}/risks")
    public ResponseEntity<ApiResponse<List<RiskItem>>> getRisks(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.getRiskItems(planId)));
    }

    @Operation(summary = "Get normalization data for the plan")
    @GetMapping("/{planId}/normalization")
    public ResponseEntity<ApiResponse<CorporateEventNormalization>> getNormalization(@PathVariable UUID planId) {
        CorporateEventNormalization result = briefAnalysisService.getNormalization(planId);
        return ResponseEntity.ok(ApiResponse.success(result != null ? result : CorporateEventNormalization.empty()));
    }

    @Operation(summary = "Generate or regenerate the Big Idea for the plan")
    @PostMapping("/{planId}/big-idea/generate")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BigIdeaResponse>> generateBigIdea(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(BigIdeaResponse.from(bigIdeaGenerationService.generateBigIdea(planId))));
    }

    @Operation(summary = "Get the stored Big Idea for the plan")
    @GetMapping("/{planId}/big-idea")
    public ResponseEntity<ApiResponse<BigIdeaResponse>> getBigIdea(@PathVariable UUID planId) {
        BigIdea bigIdea = bigIdeaGenerationService.getBigIdea(planId);
        if (bigIdea == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(ApiResponse.success(BigIdeaResponse.from(bigIdea)));
    }

    @Operation(summary = "Regenerate a specific section of the Big Idea")
    @PostMapping("/{planId}/big-idea/sections/{sectionKey}/regenerate")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BigIdeaResponse>> regenerateBigIdeaSection(
        @PathVariable UUID planId, @PathVariable String sectionKey
    ) {
        return ResponseEntity.ok(ApiResponse.success(BigIdeaResponse.from(bigIdeaGenerationService.regenerateSection(planId, sectionKey))));
    }

    @Operation(summary = "Approve the Big Idea blueprint — advances it to APPROVED status")
    @PostMapping("/{planId}/big-idea/approve")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<BigIdeaResponse>> approveBigIdea(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(BigIdeaResponse.from(bigIdeaGenerationService.approveBigIdea(planId, tenantContext.getUserId()))));
    }

    @Operation(summary = "Manually edit fields in the Big Idea draft")
    @PatchMapping("/{planId}/big-idea/draft")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BigIdeaResponse>> patchBigIdeaDraft(
        @PathVariable UUID planId,
        @Valid @RequestBody PatchBigIdeaDraftRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            BigIdeaResponse.from(bigIdeaGenerationService.patchDraft(planId, request.fields()))));
    }

    @Operation(summary = "Export the Big Idea Blueprint as a formatted PDF or DOCX document")
    @GetMapping("/{planId}/big-idea/export")
    public ResponseEntity<byte[]> exportBigIdea(
        @PathVariable UUID planId, @RequestParam(defaultValue = "pdf") String format
    ) {
        byte[] content = bigIdeaExportService.export(planId, format);
        String contentType = "docx".equalsIgnoreCase(format)
            ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            : "application/pdf";
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(contentType))
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + bigIdeaExportService.getFilename(planId, format) + "\"")
            .body(content);
    }

    @PostMapping("/{planId}/big-idea/review-link")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<BigIdeaReviewLinkResponse>> createReviewLink(
        @PathVariable UUID planId, @Valid @RequestBody CreateReviewLinkRequest request
    ) {
        List<BigIdeaReviewToken> tokens = bigIdeaReviewService.createAndSend(
            planId, tenantContext.getOrganizationId(), tenantContext.getUserId(), request.clientEmails());
        return ResponseEntity.ok(ApiResponse.success(
            new BigIdeaReviewLinkResponse(tokens.getFirst().getBatchId(), tokens.size())));
    }

    @GetMapping("/{planId}/big-idea/review-status")
    public ResponseEntity<ApiResponse<BigIdeaReviewStatusResponse>> getReviewStatus(@PathVariable UUID planId) {
        List<BigIdeaReviewToken> tokens = bigIdeaReviewService.getLatestBatch(planId, tenantContext.getOrganizationId());
        if (tokens.isEmpty()) return ResponseEntity.ok(ApiResponse.success(null));
        List<BigIdeaReviewStatusResponse.Recipient> recipients = tokens.stream()
            .map(t -> new BigIdeaReviewStatusResponse.Recipient(
                t.getStatus(), t.getClientName(), t.getClientEmail(),
                t.getClientComment(), t.getExpiresAt().toString(), t.isExpired()))
            .toList();
        return ResponseEntity.ok(ApiResponse.success(
            new BigIdeaReviewStatusResponse(tokens.getFirst().getBatchId(), recipients)));
    }

    // ---- plan objectives ----

    @GetMapping("/{planId}/objectives")
    public ResponseEntity<ApiResponse<List<PlanObjectiveService.ObjectiveDto>>> getObjectives(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(planObjectiveService.getObjectives(planId)));
    }

    @PutMapping("/{planId}/objectives")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<List<PlanObjectiveService.ObjectiveDto>>> saveObjectives(
        @PathVariable UUID planId, @Valid @RequestBody List<PlanObjectiveService.ObjectiveDto> items
    ) {
        return ResponseEntity.ok(ApiResponse.success(planObjectiveService.saveObjectives(planId, items)));
    }

    // ---- audience profile & segments ----

    @GetMapping("/{planId}/audience")
    public ResponseEntity<ApiResponse<PlanAudienceService.AudienceDto>> getAudience(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(planAudienceService.getAudience(planId)));
    }

    @PatchMapping("/{planId}/audience")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<PlanAudienceService.AudienceDto>> updateAudience(
        @PathVariable UUID planId, @RequestBody PlanAudienceService.AudienceDto request
    ) {
        return ResponseEntity.ok(ApiResponse.success(planAudienceService.updateAudience(planId, request)));
    }

    // ---- field metadata ----

    @Operation(summary = "Get per-field provenance metadata for an event")
    @GetMapping("/events/{eventId}/field-metadata")
    public ResponseEntity<ApiResponse<List<EventFieldMetadataQueryService.FieldMetadataDto>>> getFieldMetadata(
        @PathVariable String eventId
    ) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        if (event == null) return ResponseEntity.notFound().build();
        return ResponseEntity.ok(ApiResponse.success(fieldMetadataQueryService.getFieldMetadata(event.getId())));
    }

    // ---- Deliverables ----

    @GetMapping("/{planId}/services/{serviceId}/deliverables")
    public ResponseEntity<ApiResponse<List<PlanningDashboardSnapshotResponse.DeliverableItem>>> listDeliverables(
        @PathVariable UUID planId, @PathVariable UUID serviceId
    ) {
        List<PlanningDashboardSnapshotResponse.DeliverableItem> items = deliverableService
            .listByServiceRequirement(serviceId).stream()
            .map(d -> new PlanningDashboardSnapshotResponse.DeliverableItem(
                d.getId(), d.getServiceRequirementId(), d.getDescription(),
                d.getStatus(), d.getDueDate(), d.getAssignedTo(),
                d.getAcceptanceCriteria(), d.getSortOrder(), d.getCreatedAt(), d.getUpdatedAt()))
            .toList();
        return ResponseEntity.ok(ApiResponse.success(items));
    }

    public record CreateDeliverableRequest(
        @jakarta.validation.constraints.NotBlank String description,
        String dueDate, String assignedTo, String acceptanceCriteria
    ) {}

    @PostMapping("/{planId}/services/{serviceId}/deliverables")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse.DeliverableItem>> createDeliverable(
        @PathVariable UUID planId, @PathVariable UUID serviceId,
        @Valid @RequestBody CreateDeliverableRequest request
    ) {
        java.time.LocalDate dueDate = request.dueDate() != null ? java.time.LocalDate.parse(request.dueDate()) : null;
        Deliverable d = deliverableService.create(serviceId, request.description(), dueDate, request.assignedTo(), request.acceptanceCriteria());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            new PlanningDashboardSnapshotResponse.DeliverableItem(
                d.getId(), d.getServiceRequirementId(), d.getDescription(),
                d.getStatus(), d.getDueDate(), d.getAssignedTo(),
                d.getAcceptanceCriteria(), d.getSortOrder(), d.getCreatedAt(), d.getUpdatedAt())));
    }

    @PatchMapping("/{planId}/services/{serviceId}/deliverables/{deliverableId}")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse.DeliverableItem>> updateDeliverable(
        @PathVariable UUID planId, @PathVariable UUID serviceId, @PathVariable UUID deliverableId,
        @RequestBody CreateDeliverableRequest request
    ) {
        java.time.LocalDate dueDate = request.dueDate() != null ? java.time.LocalDate.parse(request.dueDate()) : null;
        Deliverable d = deliverableService.update(deliverableId, request.description(), dueDate, request.assignedTo(), request.acceptanceCriteria(), null);
        return ResponseEntity.ok(ApiResponse.success(
            new PlanningDashboardSnapshotResponse.DeliverableItem(
                d.getId(), d.getServiceRequirementId(), d.getDescription(),
                d.getStatus(), d.getDueDate(), d.getAssignedTo(),
                d.getAcceptanceCriteria(), d.getSortOrder(), d.getCreatedAt(), d.getUpdatedAt())));
    }

    @DeleteMapping("/{planId}/services/{serviceId}/deliverables/{deliverableId}")
    public ResponseEntity<ApiResponse<Void>> deleteDeliverable(
        @PathVariable UUID planId, @PathVariable UUID serviceId, @PathVariable UUID deliverableId
    ) {
        deliverableService.delete(deliverableId);
        return ResponseEntity.noContent().build();
    }

    // ---- Tasks ----

    @GetMapping("/{planId}/services/{serviceId}/tasks")
    public ResponseEntity<ApiResponse<List<PlanningDashboardSnapshotResponse.TaskItem>>> listTasks(
        @PathVariable UUID planId, @PathVariable UUID serviceId
    ) {
        List<PlanningDashboardSnapshotResponse.TaskItem> items = serviceTaskService
            .listByServiceRequirement(serviceId).stream()
            .map(t -> new PlanningDashboardSnapshotResponse.TaskItem(
                t.getId(), t.getServiceRequirementId(), t.getTitle(),
                t.getDescription(), t.getStatus(), t.getPriority(),
                t.getAssignedTo(), t.getDueDate(), t.getSortOrder(),
                t.getCreatedAt(), t.getUpdatedAt()))
            .toList();
        return ResponseEntity.ok(ApiResponse.success(items));
    }

    public record CreateTaskRequest(
        @jakarta.validation.constraints.NotBlank String title,
        String description, String priority, UUID assignedTo, String dueDate
    ) {}

    @PostMapping("/{planId}/services/{serviceId}/tasks")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse.TaskItem>> createTask(
        @PathVariable UUID planId, @PathVariable UUID serviceId, @Valid @RequestBody CreateTaskRequest request
    ) {
        java.time.LocalDate dueDate = request.dueDate() != null ? java.time.LocalDate.parse(request.dueDate()) : null;
        ServiceTask t = serviceTaskService.create(serviceId, request.title(), request.description(), request.priority(), request.assignedTo(), dueDate);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            new PlanningDashboardSnapshotResponse.TaskItem(
                t.getId(), t.getServiceRequirementId(), t.getTitle(),
                t.getDescription(), t.getStatus(), t.getPriority(),
                t.getAssignedTo(), t.getDueDate(), t.getSortOrder(),
                t.getCreatedAt(), t.getUpdatedAt())));
    }

    @PatchMapping("/{planId}/services/{serviceId}/tasks/{taskId}")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse.TaskItem>> updateTask(
        @PathVariable UUID planId, @PathVariable UUID serviceId, @PathVariable UUID taskId,
        @RequestBody CreateTaskRequest request
    ) {
        java.time.LocalDate dueDate = request.dueDate() != null ? java.time.LocalDate.parse(request.dueDate()) : null;
        ServiceTask t = serviceTaskService.update(taskId, request.title(), request.description(), null, request.priority(), request.assignedTo(), dueDate);
        return ResponseEntity.ok(ApiResponse.success(
            new PlanningDashboardSnapshotResponse.TaskItem(
                t.getId(), t.getServiceRequirementId(), t.getTitle(),
                t.getDescription(), t.getStatus(), t.getPriority(),
                t.getAssignedTo(), t.getDueDate(), t.getSortOrder(),
                t.getCreatedAt(), t.getUpdatedAt())));
    }

    @DeleteMapping("/{planId}/services/{serviceId}/tasks/{taskId}")
    public ResponseEntity<ApiResponse<Void>> deleteTask(
        @PathVariable UUID planId, @PathVariable UUID serviceId, @PathVariable UUID taskId
    ) {
        serviceTaskService.delete(taskId);
        return ResponseEntity.noContent().build();
    }

    // ---- Lifecycle Transition ----

    public record TransitionLifecycleRequest(@jakarta.validation.constraints.NotBlank String lifecycleStatus) {}

    @PatchMapping("/{planId}/services/{serviceId}/lifecycle")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse.ServiceNode>> transitionLifecycle(
        @PathVariable UUID planId, @PathVariable UUID serviceId,
        @Valid @RequestBody TransitionLifecycleRequest request
    ) {
        planGenerationService.updateServiceLifecycle(planId, serviceId, request.lifecycleStatus());
        PlanningDashboardSnapshotResponse snapshot = dashboardSnapshotService.getByPlanId(planId);
        PlanningDashboardSnapshotResponse.ServiceNode updated = snapshot.serviceGraph().nodes().stream()
            .filter(n -> n.id().equals(serviceId)).findFirst().orElse(null);
        return ResponseEntity.ok(ApiResponse.success(updated));
    }
}
