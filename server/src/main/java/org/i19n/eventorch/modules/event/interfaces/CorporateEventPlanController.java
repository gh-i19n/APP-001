package org.i19n.eventorch.modules.event.interfaces;

import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.EventService;
import org.i19n.eventorch.modules.event.application.extraction.BigIdeaGenerationService;
import org.i19n.eventorch.modules.event.application.extraction.BriefAnalysisService;
import org.i19n.eventorch.modules.event.application.extraction.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.application.extraction.CorporatePlanGenerationService;
import org.i19n.eventorch.modules.event.application.extraction.PlanImpactAnalyzer;
import org.i19n.eventorch.modules.event.application.extraction.PlanningDashboardSnapshotService;
import org.i19n.eventorch.modules.event.application.planning.OpenItemConstraintConversionService;
import org.i19n.eventorch.modules.event.application.planning.OpenItemRiskConversionService;
import org.i19n.eventorch.modules.event.application.planning.OpenItemServiceConversionService;
import org.i19n.eventorch.modules.event.application.extraction.export.BigIdeaExportService;
import org.i19n.eventorch.modules.event.application.review.BigIdeaReviewService;
import org.i19n.eventorch.modules.event.application.review.BriefUnderstandingReviewService;
import org.i19n.eventorch.modules.event.domain.model.Event;
import org.i19n.eventorch.modules.event.domain.planning.BigIdeaReviewToken;
import org.i19n.eventorch.modules.event.domain.planning.PlanPatch;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.domain.planning.*;
import org.i19n.eventorch.modules.event.application.extraction.model.BigIdea;
import org.i19n.eventorch.modules.event.interfaces.dto.BigIdeaResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.BigIdeaReviewLinkResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.BigIdeaReviewStatusResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.BriefUnderstandingResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.BriefUnderstandingReviewStatusResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.CreateReviewLinkRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.CorporateEventPlanResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.CreatePlanningDependencyRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.CreateServiceRequirementRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.ConvertOpenItemToConstraintRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.ConvertOpenItemToRiskRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.ConvertOpenItemToServiceRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.OpenItemServiceConversionResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.UpdateServiceRequirementTimingRequest;
import org.i19n.eventorch.modules.event.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlanObjectiveRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.i19n.eventorch.shared.ApiResponse;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import tools.jackson.core.type.TypeReference;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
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
    private final PlanObjectiveRepository objectiveRepository;
    private final CorporateEventPlanRepository planRepository;
    private final org.i19n.eventorch.modules.event.infrastructure.repository.EventFieldMetadataRepository fieldMetadataRepository;
    private final org.i19n.eventorch.modules.event.infrastructure.repository.EventRepository eventRepository;
    private final org.i19n.eventorch.modules.event.application.extraction.PlanImpactAnalyzer planImpactAnalyzer;
    private final org.i19n.eventorch.modules.event.infrastructure.repository.PlanPatchRepository planPatchRepository;
    private final TenantContext tenantContext;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Operation(summary = "Get generated Planning Phase plan")
    @GetMapping("/{planId}")
    public ResponseEntity<ApiResponse<CorporateEventPlanResponse>> getPlan(
        @PathVariable UUID planId
    ) {
        CorporateEventPlan plan = planGenerationService.getPlanEntity(planId);
        if (plan == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(ApiResponse.success(CorporateEventPlanResponse.from(plan)));
    }

    @Operation(summary = "Get the current Understanding of the Brief")
    @GetMapping("/{planId}/understanding")
    public ResponseEntity<ApiResponse<BriefUnderstandingResponse>> getBriefUnderstanding(
        @PathVariable UUID planId
    ) {
        BriefUnderstandingResponse understanding = briefUnderstandingService.get(planId);
        return ResponseEntity.ok(ApiResponse.success(understanding));
    }

    @Operation(summary = "Send the Understanding of the Brief to clients for confirmation")
    @PostMapping("/{planId}/understanding/review-link")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<BigIdeaReviewLinkResponse>> createUnderstandingReviewLink(
        @PathVariable UUID planId,
        @Valid @RequestBody CreateReviewLinkRequest request
    ) {
        List<BigIdeaReviewToken> tokens = briefUnderstandingReviewService.createAndSend(
            planId,
            tenantContext.getOrganizationId(),
            tenantContext.getUserId(),
            request.clientEmails()
        );
        return ResponseEntity.ok(ApiResponse.success(
            new BigIdeaReviewLinkResponse(tokens.getFirst().getBatchId(), tokens.size())));
    }

    @Operation(summary = "Get the latest client review status for the Understanding of the Brief")
    @GetMapping("/{planId}/understanding/review-status")
    public ResponseEntity<ApiResponse<BriefUnderstandingReviewStatusResponse>>
        getUnderstandingReviewStatus(@PathVariable UUID planId) {
        List<BigIdeaReviewToken> tokens = briefUnderstandingReviewService.getLatestBatch(
            planId,
            tenantContext.getOrganizationId()
        );
        if (tokens.isEmpty()) {
            return ResponseEntity.ok(ApiResponse.success(null));
        }
        List<BriefUnderstandingReviewStatusResponse.Recipient> recipients = tokens.stream()
            .map(token -> new BriefUnderstandingReviewStatusResponse.Recipient(
                token.getStatus(),
                token.getClientName(),
                token.getClientEmail(),
                token.getClientComment(),
                token.getExpiresAt().toString(),
                token.isExpired()
            ))
            .toList();
        return ResponseEntity.ok(ApiResponse.success(
            new BriefUnderstandingReviewStatusResponse(
                tokens.getFirst().getBatchId(),
                recipients
            )
        ));
    }

    @Operation(summary = "Initialize or regenerate the executable Planning Phase workspace")
    @PostMapping("/{planId}/generate")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<PlanningPlanGeneration>> generatePlan(
        @PathVariable UUID planId
    ) {
        PlanningPlanGeneration result = planGenerationService.generatePlan(planId);
        return ResponseEntity.ok(ApiResponse.success(result));
    }

    @Operation(summary = "Get Planning Phase dashboard snapshot")
    @GetMapping("/{planId}/dashboard-snapshot")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse>> getDashboardSnapshot(
        @PathVariable UUID planId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            dashboardSnapshotService.getByPlanId(planId)));
    }

    @Operation(summary = "Get Planning Phase dashboard snapshot for an event (UUID or slug)")
    @GetMapping("/events/{eventId}/dashboard-snapshot")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse>> getDashboardSnapshotByEvent(
        @PathVariable String eventId
    ) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        return ResponseEntity.ok(ApiResponse.success(
            dashboardSnapshotService.getByEventId(event.getId())));
    }

    @Operation(summary = "Return readiness scores for planning, coordination, and execution")
    @GetMapping("/{planId}/readiness")
    public ResponseEntity<ApiResponse<PlanningPlanGeneration.ReadinessScoresDef>> getReadiness(
        @PathVariable UUID planId
    ) {
        org.i19n.eventorch.modules.event.domain.planning.CorporateEventPlan plan =
            planRepository.findById(planId).orElse(null);
        if (plan == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(ApiResponse.success(
            new PlanningPlanGeneration.ReadinessScoresDef(
                new PlanningPlanGeneration.PhaseScoreDef(
                    plan.getPlanningReadinessScore() != null ? plan.getPlanningReadinessScore() : 0,
                    scoreLabel(plan.getPlanningReadinessScore()), List.of()),
                new PlanningPlanGeneration.PhaseScoreDef(
                    plan.getCoordinationReadinessScore() != null ? plan.getCoordinationReadinessScore() : 0,
                    scoreLabel(plan.getCoordinationReadinessScore()), List.of()),
                new PlanningPlanGeneration.PhaseScoreDef(
                    plan.getExecutionReadinessScore() != null ? plan.getExecutionReadinessScore() : 0,
                    scoreLabel(plan.getExecutionReadinessScore()), List.of())
            )
        ));
    }

    private String scoreLabel(Integer score) {
        if (score == null || score < 40) return "NOT_READY";
        if (score < 70) return "PARTIALLY_READY";
        if (score < 90) return "READY_WITH_MINOR_GAPS";
        return "READY";
    }

    @Operation(summary = "Approve the Planning Phase plan")
    @PostMapping("/{planId}/approve")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<CorporateEventPlanResponse>> approvePlan(
        @PathVariable UUID planId
    ) {
        CorporateEventPlan plan = planGenerationService.approvePlan(planId);
        return ResponseEntity.ok(ApiResponse.success(CorporateEventPlanResponse.from(plan)));
    }

    @Operation(summary = "Get available catalog services for a workstream (excludes already-added)")
    @GetMapping("/{planId}/catalog/workstream/{workstreamSlug}")
    public ResponseEntity<ApiResponse<org.i19n.eventorch.modules.event.interfaces.dto.WorkstreamCatalogResponse>>
    getAvailableWorkstreamServices(
        @PathVariable UUID planId,
        @PathVariable String workstreamSlug
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            planGenerationService.getAvailableWorkstreamServices(planId, workstreamSlug)));
    }

    @Operation(summary = "Add a catalog service to a workstream")
    @PostMapping("/{planId}/catalog/workstream/{workstreamSlug}/add/{serviceSlug}")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<org.i19n.eventorch.modules.event.domain.planning.ServiceRequirement>>
    addCatalogService(
        @PathVariable UUID planId,
        @PathVariable String workstreamSlug,
        @PathVariable String serviceSlug
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            planGenerationService.addCatalogService(planId, workstreamSlug, serviceSlug)));
    }

    @Operation(summary = "Remove a catalog service from a workstream")
    @DeleteMapping("/{planId}/catalog/workstream/{workstreamSlug}/remove/{serviceSlug}")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<Void> removeCatalogService(
        @PathVariable UUID planId,
        @PathVariable String workstreamSlug,
        @PathVariable String serviceSlug
    ) {
        planGenerationService.removeCatalogService(planId, workstreamSlug, serviceSlug);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Get workstreams for the plan")
    @GetMapping("/{planId}/workstreams")
    public ResponseEntity<ApiResponse<List<Workstream>>> getWorkstreams(
        @PathVariable UUID planId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            planGenerationService.getWorkstreams(planId)));
    }

    @Operation(summary = "Update a workstream's name, description, ownerRole, or lead")
    @PatchMapping("/{planId}/workstreams/{workstreamId}")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<Workstream>> updateWorkstream(
        @PathVariable UUID planId,
        @PathVariable UUID workstreamId,
        @RequestBody UpdateWorkstreamRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            planGenerationService.updateWorkstream(
                planId, workstreamId, request.name(), request.description(),
                request.ownerRole(), request.leadTeamMemberId())));
    }

    public record UpdateWorkstreamRequest(String name, String description, String ownerRole, UUID leadTeamMemberId) {}

    @Operation(summary = "Archive (soft-delete) a workstream from the plan. Services are moved to moveToWorkstreamId if provided, otherwise unassigned.")
    @DeleteMapping("/{planId}/workstreams/{workstreamId}")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<Void> archiveWorkstream(
        @PathVariable UUID planId,
        @PathVariable UUID workstreamId,
        @RequestParam(required = false) UUID moveToWorkstreamId
    ) {
        planGenerationService.archiveWorkstream(planId, workstreamId, moveToWorkstreamId);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Get required services for the plan")
    @GetMapping("/{planId}/services")
    public ResponseEntity<ApiResponse<List<ServiceRequirement>>> getServices(
        @PathVariable UUID planId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            planGenerationService.getServiceRequirements(planId)));
    }

    @Operation(summary = "Update timing for a service requirement")
    @PatchMapping("/services/{serviceRequirementId}/timing")
    public ResponseEntity<ApiResponse<ServiceRequirement>> updateServiceRequirementTiming(
        @PathVariable UUID serviceRequirementId,
        @Valid @RequestBody UpdateServiceRequirementTimingRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            planGenerationService.updateServiceRequirementTiming(
                serviceRequirementId, request.timing())));
    }

    @Operation(summary = "Update service requirement fields")
    @PatchMapping("/services/{serviceRequirementId}")
    public ResponseEntity<ApiResponse<ServiceRequirement>> updateServiceRequirement(
        @PathVariable UUID serviceRequirementId,
        @RequestBody Map<String, Object> fields
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            planGenerationService.updateServiceRequirementFields(serviceRequirementId, fields)));
    }

    @Operation(summary = "Add a service requirement to a workstream")
    @PostMapping("/{planId}/services")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<ServiceRequirement>> createServiceRequirement(
        @PathVariable UUID planId,
        @Valid @RequestBody CreateServiceRequirementRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            planGenerationService.createServiceRequirement(
                planId, request.serviceName(), request.workstreamId(), request.priority(),
                request.category(), request.timing(), request.description(), request.ownerRole())));
    }

    @DeleteMapping("/{planId}/services/{serviceId}")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<Void> deleteServiceRequirement(
        @PathVariable UUID planId,
        @PathVariable UUID serviceId
    ) {
        planGenerationService.deleteServiceRequirement(planId, serviceId);
        return ResponseEntity.noContent().build();
    }

    @PostMapping("/{planId}/services/{serviceId}/duplicate")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<ServiceRequirement>> duplicateServiceRequirement(
        @PathVariable UUID planId,
        @PathVariable UUID serviceId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            planGenerationService.duplicateServiceRequirement(planId, serviceId)));
    }

    @Operation(summary = "Convert a resolved open item into a service requirement")
    @PostMapping("/{planId}/open-items/{sourceType}/{sourceId}/convert-to-service")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<OpenItemServiceConversionResponse>> convertOpenItemToService(
        @PathVariable UUID planId,
        @PathVariable OpenItemServiceConversion.SourceType sourceType,
        @PathVariable UUID sourceId,
        @RequestBody ConvertOpenItemToServiceRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(openItemServiceConversionService.convert(
            planId,
            sourceType,
            sourceId,
            request,
            tenantContext.getOrganizationId(),
            tenantContext.getUserId()
        )));
    }

    @Operation(summary = "Convert a resolved open item into a constraint on an existing service")
    @PostMapping("/{planId}/open-items/{sourceType}/{sourceId}/convert-to-constraint")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<OpenItemServiceConversionResponse>> convertOpenItemToConstraint(
        @PathVariable UUID planId,
        @PathVariable OpenItemServiceConversion.SourceType sourceType,
        @PathVariable UUID sourceId,
        @RequestBody ConvertOpenItemToConstraintRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(openItemConstraintConversionService.convert(
            planId,
            sourceType,
            sourceId,
            request,
            tenantContext.getOrganizationId(),
            tenantContext.getUserId()
        )));
    }

    @Operation(summary = "Convert a resolved open item into a risk in the risk graph")
    @PostMapping("/{planId}/open-items/{sourceType}/{sourceId}/convert-to-risk")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<OpenItemServiceConversionResponse>> convertOpenItemToRisk(
        @PathVariable UUID planId,
        @PathVariable OpenItemServiceConversion.SourceType sourceType,
        @PathVariable UUID sourceId,
        @RequestBody ConvertOpenItemToRiskRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(openItemRiskConversionService.convert(
            planId,
            sourceType,
            sourceId,
            request,
            tenantContext.getOrganizationId(),
            tenantContext.getUserId()
        )));
    }

    @Operation(summary = "List open items already converted to service requirements")
    @GetMapping("/{planId}/open-item-service-conversions")
    public ResponseEntity<ApiResponse<List<OpenItemServiceConversionResponse>>> listOpenItemServiceConversions(
        @PathVariable UUID planId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            openItemServiceConversionService.list(
                planId,
                tenantContext.getOrganizationId()
            )));
    }

    @Operation(summary = "Get dependency edges for the plan")
    @GetMapping("/{planId}/dependencies")
    public ResponseEntity<ApiResponse<List<DependencyEdge>>> getDependencies(
        @PathVariable UUID planId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            planGenerationService.getDependencyEdges(planId)));
    }

    @Operation(summary = "Create a planning dependency edge")
    @PostMapping("/{planId}/dependencies")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<DependencyEdge>> createDependency(
        @PathVariable UUID planId,
        @Valid @RequestBody CreatePlanningDependencyRequest request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            planGenerationService.createDependencyEdge(
                planId,
                request.upstreamServiceId(),
                request.downstreamServiceId(),
                request.dependencyType(),
                request.isBlocking(),
                request.critical(),
                request.reason()
            )));
    }

    @Operation(summary = "Delete a planning dependency edge")
    @DeleteMapping("/{planId}/dependencies/{dependencyId}")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<Void>> deleteDependency(
        @PathVariable UUID planId,
        @PathVariable UUID dependencyId
    ) {
        planGenerationService.deleteDependencyEdge(planId, dependencyId);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Get risk items for the plan")
    @GetMapping("/{planId}/risks")
    public ResponseEntity<ApiResponse<List<RiskItem>>> getRisks(
        @PathVariable UUID planId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            planGenerationService.getRiskItems(planId)));
    }

    @Operation(summary = "Get normalization data for the plan")
    @GetMapping("/{planId}/normalization")
    public ResponseEntity<ApiResponse<CorporateEventNormalization>> getNormalization(
        @PathVariable UUID planId
    ) {
        CorporateEventNormalization result = briefAnalysisService.getNormalization(planId);
        return ResponseEntity.ok(ApiResponse.success(result != null
            ? result : CorporateEventNormalization.empty()));
    }

    @Operation(summary = "Generate or regenerate the Big Idea for the plan")
    @PostMapping("/{planId}/big-idea/generate")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BigIdeaResponse>> generateBigIdea(
        @PathVariable UUID planId
    ) {
        BigIdea bigIdea = bigIdeaGenerationService.generateBigIdea(planId);
        return ResponseEntity.ok(ApiResponse.success(BigIdeaResponse.from(bigIdea)));
    }

    @Operation(summary = "Get the stored Big Idea for the plan")
    @GetMapping("/{planId}/big-idea")
    public ResponseEntity<ApiResponse<BigIdeaResponse>> getBigIdea(
        @PathVariable UUID planId
    ) {
        BigIdea bigIdea = bigIdeaGenerationService.getBigIdea(planId);
        if (bigIdea == null) {
            return ResponseEntity.notFound().build();
        }
        return ResponseEntity.ok(ApiResponse.success(BigIdeaResponse.from(bigIdea)));
    }

    @Operation(summary = "Regenerate a specific section of the Big Idea")
    @PostMapping("/{planId}/big-idea/sections/{sectionKey}/regenerate")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BigIdeaResponse>> regenerateBigIdeaSection(
        @PathVariable UUID planId,
        @PathVariable String sectionKey
    ) {
        BigIdea updated = bigIdeaGenerationService.regenerateSection(planId, sectionKey);
        return ResponseEntity.ok(ApiResponse.success(BigIdeaResponse.from(updated)));
    }

    @Operation(summary = "Approve the Big Idea blueprint — advances it to APPROVED status")
    @PostMapping("/{planId}/big-idea/approve")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<BigIdeaResponse>> approveBigIdea(
        @PathVariable UUID planId
    ) {
        BigIdea approved = bigIdeaGenerationService.approveBigIdea(planId);
        return ResponseEntity.ok(ApiResponse.success(BigIdeaResponse.from(approved)));
    }

    @Operation(summary = "Export the Big Idea Blueprint as a formatted PDF or DOCX document")
    @GetMapping("/{planId}/big-idea/export")
    public ResponseEntity<byte[]> exportBigIdea(
        @PathVariable UUID planId,
        @RequestParam(defaultValue = "pdf") String format
    ) {
        byte[] content = bigIdeaExportService.export(planId, format);
        String filename = bigIdeaExportService.getFilename(planId, format);
        String contentType = "docx".equalsIgnoreCase(format)
            ? "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
            : "application/pdf";
        return ResponseEntity.ok()
            .contentType(MediaType.parseMediaType(contentType))
            .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
            .body(content);
    }

    // ---- big idea review ----

    @PostMapping("/{planId}/big-idea/review-link")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<BigIdeaReviewLinkResponse>> createReviewLink(
        @PathVariable UUID planId,
        @Valid @RequestBody CreateReviewLinkRequest request
    ) {
        List<BigIdeaReviewToken> tokens = bigIdeaReviewService.createAndSend(
            planId, tenantContext.getOrganizationId(), tenantContext.getUserId(),
            request.clientEmails());
        return ResponseEntity.ok(ApiResponse.success(
            new BigIdeaReviewLinkResponse(tokens.getFirst().getBatchId(), tokens.size())));
    }

    @GetMapping("/{planId}/big-idea/review-status")
    public ResponseEntity<ApiResponse<BigIdeaReviewStatusResponse>> getReviewStatus(
        @PathVariable UUID planId
    ) {
        List<BigIdeaReviewToken> tokens =
            bigIdeaReviewService.getLatestBatch(planId, tenantContext.getOrganizationId());
        if (tokens.isEmpty()) {
            return ResponseEntity.ok(ApiResponse.success(null));
        }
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
    public ResponseEntity<ApiResponse<List<ObjectiveDto>>> getObjectives(@PathVariable UUID planId) {
        List<ObjectiveDto> list = objectiveRepository.findByPlanIdOrderByPriorityAscSortOrderAsc(planId)
            .stream()
            .map(o -> new ObjectiveDto(o.getId(), o.getSortOrder(), o.getText(), o.getMetric(), o.getPriority()))
            .toList();
        return ResponseEntity.ok(ApiResponse.success(list));
    }

    @PutMapping("/{planId}/objectives")
    @Transactional
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<List<ObjectiveDto>>> saveObjectives(
        @PathVariable UUID planId,
        @Valid @RequestBody List<ObjectiveDto> items
    ) {
        objectiveRepository.deleteByPlanId(planId);
        List<PlanObjective> saved = new ArrayList<>();
        for (int i = 0; i < items.size(); i++) {
            ObjectiveDto dto = items.get(i);
            PlanObjective obj = new PlanObjective();
            obj.setId(UUID.randomUUID());
            obj.setPlanId(planId);
            obj.setSortOrder(i);
            obj.setText(dto.text() != null ? dto.text() : "");
            obj.setMetric(dto.metric());
            obj.setPriority(dto.priority() > 0 ? dto.priority() : 3);
            saved.add(objectiveRepository.save(obj));
        }
        List<ObjectiveDto> result = saved.stream()
            .map(o -> new ObjectiveDto(o.getId(), o.getSortOrder(), o.getText(), o.getMetric(), o.getPriority()))
            .toList();
        return ResponseEntity.ok(ApiResponse.success(result));
    }

    public record ObjectiveDto(UUID id, int sortOrder, String text, String metric, int priority) {}

    // ---- audience profile & segments ----

    @GetMapping("/{planId}/audience")
    public ResponseEntity<ApiResponse<AudienceDto>> getAudience(@PathVariable UUID planId) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        return ResponseEntity.ok(ApiResponse.success(toAudienceDto(plan)));
    }

    @PatchMapping("/{planId}/audience")
    @Transactional
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<AudienceDto>> updateAudience(
        @PathVariable UUID planId,
        @RequestBody AudienceDto request
    ) {
        CorporateEventPlan plan = planRepository.findById(planId)
            .orElseThrow(() -> new IllegalArgumentException("Plan not found: " + planId));
        plan.setAudienceProfile(request.audienceProfile());
        plan.setAudienceSegmentsJson(serializeSegments(request.audienceSegments()));
        planRepository.save(plan);
        return ResponseEntity.ok(ApiResponse.success(toAudienceDto(plan)));
    }

    // ---- field metadata ----

    @Operation(summary = "Get per-field provenance metadata for an event")
    @GetMapping("/events/{eventId}/field-metadata")
    public ResponseEntity<ApiResponse<List<FieldMetadataDto>>> getFieldMetadata(
        @PathVariable String eventId
    ) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        if (event == null) {
            return ResponseEntity.notFound().build();
        }
        List<FieldMetadataDto> metadata = fieldMetadataRepository
            .findByEventIdOrderByFieldPathAsc(event.getId())
            .stream()
            .map(m -> new FieldMetadataDto(
                m.getId(),
                m.getFieldPath(),
                m.getSource().name(),
                m.getConfirmationStatus().name(),
                m.getConfidence(),
                m.getSourceEvidence(),
                m.getUpdatedAtMeta()))
            .toList();
        return ResponseEntity.ok(ApiResponse.success(metadata));
    }

    public record FieldMetadataDto(
        UUID id,
        String fieldPath,
        String source,
        String confirmationStatus,
        java.math.BigDecimal confidence,
        String sourceEvidence,
        java.time.Instant updatedAt
    ) {}

    private AudienceDto toAudienceDto(CorporateEventPlan plan) {
        return new AudienceDto(plan.getAudienceProfile(), deserializeSegments(plan.getAudienceSegmentsJson()));
    }

    private List<String> deserializeSegments(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<List<String>>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    private String serializeSegments(List<String> segments) {
        if (segments == null || segments.isEmpty()) return null;
        try {
            return objectMapper.writeValueAsString(segments);
        } catch (Exception e) {
            return null;
        }
    }

    public record AudienceDto(String audienceProfile, List<String> audienceSegments) {}

    // ---- change impact preview ----

    @Operation(summary = "Preview cascading downstream effects before applying event field changes")
    @PostMapping("/events/{eventId}/preview-impact")
    public ResponseEntity<ApiResponse<PlanImpactPreviewDto>> previewImpact(
        @PathVariable String eventId,
        @RequestBody Map<String, Object> body
    ) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        if (event == null) return ResponseEntity.notFound().build();

        @SuppressWarnings("unchecked")
        Map<String, Object> changedFields = (Map<String, Object>) body.get("changedFields");
        if (changedFields == null || changedFields.isEmpty()) {
            return ResponseEntity.badRequest().body(ApiResponse.error("No changedFields provided."));
        }

        PlanImpactAnalyzer.ImpactPreview preview = planImpactAnalyzer.analyze(event.getId(), changedFields);

        UUID previewId = UUID.randomUUID();
        return ResponseEntity.ok(ApiResponse.success(
            new PlanImpactPreviewDto(previewId, preview)));
    }

    @Operation(summary = "Apply event field changes and cascading service updates atomically")
    @PostMapping("/events/{eventId}/apply-changes")
    @PreAuthorize("@eventPerms.canByEventId(#eventId, 'EDIT_EVENT')")
    @Transactional
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse>> applyChanges(
        @PathVariable String eventId,
        @RequestBody ApplyChangesRequest request
    ) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        if (event == null) return ResponseEntity.notFound().build();

        UUID batchId = request.batchId() != null ? request.batchId() : UUID.randomUUID();

        for (Map.Entry<String, Object> entry : request.changedFields().entrySet()) {
            String field = entry.getKey();
            String value = entry.getValue() != null ? entry.getValue().toString() : null;
            applyEventField(event, field, value);
        }
        eventRepository.save(event);

        PlanningDashboardSnapshotResponse snapshot = dashboardSnapshotService.getByEventId(event.getId());
        return ResponseEntity.ok(ApiResponse.success(snapshot));
    }

    @Operation(summary = "Revert all patches from a batch")
    @PostMapping("/events/{eventId}/revert-changes")
    @PreAuthorize("@eventPerms.canByEventId(#eventId, 'EDIT_EVENT')")
    @Transactional
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse>> revertChanges(
        @PathVariable String eventId,
        @RequestBody Map<String, Object> body
    ) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        if (event == null) return ResponseEntity.notFound().build();

        String batchIdStr = (String) body.get("batchId");
        if (batchIdStr == null) {
            return ResponseEntity.badRequest().body(ApiResponse.error("batchId is required."));
        }
        UUID batchId = UUID.fromString(batchIdStr);

        List<PlanPatch> patches = planPatchRepository.findAll().stream()
            .filter(p -> batchId.equals(p.getBatchId())
                && p.getStatus() != PlanPatch.PatchStatus.REJECTED)
            .toList();

        for (PlanPatch patch : patches) {
            patch.setStatus(PlanPatch.PatchStatus.REJECTED);
            patch.setUpdatedAt(java.time.Instant.now());
        }
        planPatchRepository.saveAll(patches);

        PlanningDashboardSnapshotResponse snapshot = dashboardSnapshotService.getByEventId(event.getId());
        return ResponseEntity.ok(ApiResponse.success(snapshot));
    }

    @SuppressWarnings("unchecked")
    private void applyEventField(Event event, String field, String value) {
        switch (field) {
            case "name" -> event.setName(value);
            case "description" -> event.setDescription(value);
            case "venueName" -> event.setVenueName(value);
            case "venueAddress" -> event.setVenueAddress(value);
            case "corporateClient" -> event.setCorporateClient(value);
            case "leadPlannerName" -> event.setLeadPlannerName(value);
            case "timezone" -> event.setTimezone(value);
            case "planningCurrency" -> event.setPlanningCurrency(value);
            case "attendeeCount" -> {
                try { event.setAttendeeCount(Integer.parseInt(value)); }
                catch (NumberFormatException ignored) {}
            }
            case "planningBudget" -> {
                try { event.setPlanningBudget(new java.math.BigDecimal(value)); }
                catch (NumberFormatException ignored) {}
            }
            case "startDate" -> {
                try { event.setStartDate(java.time.LocalDate.parse(value)); }
                catch (Exception ignored) {}
            }
            case "endDate" -> {
                try { event.setEndDate(java.time.LocalDate.parse(value)); }
                catch (Exception ignored) {}
            }
            case "planningDeadline" -> {
                try { event.setPlanningDeadline(java.time.LocalDate.parse(value)); }
                catch (Exception ignored) {}
            }
        }
    }

    public record ApplyChangesRequest(Map<String, Object> changedFields, UUID batchId, UUID previewId) {}

    public record PlanImpactPreviewDto(
        UUID previewId,
        PlanImpactAnalyzer.ImpactPreview preview
    ) {}

}
