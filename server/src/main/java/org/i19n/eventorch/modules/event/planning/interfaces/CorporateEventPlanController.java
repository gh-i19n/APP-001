package org.i19n.eventorch.modules.event.planning.interfaces;

import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.CorporatePlanGenerationService;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.application.extraction.export.BriefUnderstandingExportService;
import org.i19n.eventorch.modules.event.planning.application.PlanningDashboardSnapshotService;
import org.i19n.eventorch.modules.event.planning.application.extraction.model.PlanningPlanGeneration;
import org.i19n.eventorch.modules.event.intake.application.ApplyBriefUnderstandingEditService;
import org.i19n.eventorch.modules.event.intake.application.BriefUnderstandingService;
import org.i19n.eventorch.modules.event.intake.application.review.BriefUnderstandingReviewService;
import org.i19n.eventorch.modules.event.planning.domain.model.Event;
import org.i19n.eventorch.modules.event.planning.domain.planning.*;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.AcknowledgeAssumptionRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CorporateEventPlanResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationProposalStatusResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.DismissContradictionRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CreatePlanningDependencyRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CreateReviewLinkRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CreateServiceRequirementRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PatchUobSectionRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.UpdateServiceRequirementTimingRequest;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CapabilityCatalogListResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CapabilityCatalogResponse;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefUnderstandingResponse;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefUnderstandingReviewStatusResponse;
import org.i19n.eventorch.modules.event.intake.interfaces.dto.BriefUnderstandingReviewLinkResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import jakarta.validation.Valid;
import org.springframework.http.HttpHeaders;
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
    private final BriefUnderstandingService briefUnderstandingService;
    private final ApplyBriefUnderstandingEditService applyBriefUnderstandingEditService;
    private final BriefUnderstandingReviewService briefUnderstandingReviewService;
    private final BriefUnderstandingExportService briefUnderstandingExportService;
    private final PlanningDashboardSnapshotService dashboardSnapshotService;
    private final EventService eventService;
    private final TenantContext tenantContext;

    @Operation(summary = "Get generated Planning Phase plan")
    @GetMapping("/{planId}")
    public ResponseEntity<ApiResponse<CorporateEventPlanResponse>> getPlan(@PathVariable UUID planId) {
        CorporateEventPlan plan = planGenerationService.getPlanEntity(planId);
        if (plan == null)
            return ResponseEntity.notFound().build();
        return ResponseEntity.ok(ApiResponse.success(CorporateEventPlanResponse.from(plan)));
    }

    @Operation(summary = "Get the current Understanding of the Brief")
    @GetMapping("/{planId}/understanding")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'READ')")
    public ResponseEntity<ApiResponse<BriefUnderstandingResponse>> getBriefUnderstanding(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(briefUnderstandingService.get(planId)));
    }

    @Operation(summary = "Export the Brief Understanding as PDF or DOCX")
    @GetMapping("/{planId}/understanding/export")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'READ')")
    public ResponseEntity<byte[]> exportBriefUnderstanding(
            @PathVariable UUID planId,
            @RequestParam(defaultValue = "pdf") String format) {
        byte[] content = briefUnderstandingExportService.export(planId, format);
        return ResponseEntity.ok()
                .contentType(MediaType.parseMediaType(
                        briefUnderstandingExportService.getContentType(format)))
                .header(HttpHeaders.CONTENT_DISPOSITION,
                        "attachment; filename=\"" + briefUnderstandingExportService.getFilename(planId, format) + "\"")
                .body(content);
    }

    @Operation(summary = "Send the Understanding of the Brief to clients for confirmation")
    @PostMapping("/{planId}/understanding/review-link")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<BriefUnderstandingReviewLinkResponse>> createUnderstandingReviewLink(
            @PathVariable UUID planId,
            @Valid @RequestBody CreateReviewLinkRequest request) {
        BriefUnderstandingReviewService.ReviewSendResult result = briefUnderstandingReviewService.createAndSend(
            planId, tenantContext.getOrganizationId(), tenantContext.getUserId(), request.clientEmails());
        return ResponseEntity.ok(ApiResponse.success(
                new BriefUnderstandingReviewLinkResponse(
                    result.sentTokens().getFirst().getBatchId(),
                    result.sentTokens().size(),
                    result.failedRecipients())));
    }

    @Operation(summary = "Patch a section in the draft Understanding of the Brief")
    @PatchMapping("/{planId}/understanding/draft")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BriefUnderstandingResponse>> patchUnderstandingDraftSection(
            @PathVariable UUID planId,
            @Valid @RequestBody PatchUobSectionRequest request) {
        return ResponseEntity.ok(ApiResponse.success(
                applyBriefUnderstandingEditService.patchDraftSection(
                        planId, request.sectionKey(), request.fields())));
    }

    @Operation(summary = "Dismiss an intra-document contradiction in the draft Understanding of the Brief")
    @PostMapping("/{planId}/understanding/draft/contradictions/dismiss")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BriefUnderstandingResponse>> dismissContradiction(
            @PathVariable UUID planId,
            @Valid @RequestBody DismissContradictionRequest request) {
        return ResponseEntity.ok(ApiResponse.success(
                briefUnderstandingService.dismissContradiction(
                        planId, request.toContradictionItem())));
    }

    @Operation(summary = "Acknowledge an assumption in the draft Understanding of the Brief")
    @PostMapping("/{planId}/understanding/draft/assumptions/acknowledge")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<BriefUnderstandingResponse>> acknowledgeAssumption(
            @PathVariable UUID planId,
            @Valid @RequestBody AcknowledgeAssumptionRequest request) {
        return ResponseEntity.ok(ApiResponse.success(
                briefUnderstandingService.acknowledgeAssumption(
                        planId, request.toAssumptionItem())));
    }

    @Operation(summary = "Confirm one chapter of the Brief Understanding")
    @PostMapping("/{planId}/understanding/chapters/{chapterId}/confirm")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<BriefUnderstandingResponse>> confirmUnderstandingChapter(
            @PathVariable UUID planId,
            @PathVariable String chapterId) {
        return ResponseEntity.ok(ApiResponse.success(
                briefUnderstandingService.confirmChapter(
                        planId, chapterId, tenantContext.getUserId())));
    }

    @Operation(summary = "Confirm every chapter of the Brief Understanding")
    @PostMapping("/{planId}/understanding/chapters/confirm-all")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<BriefUnderstandingResponse>> confirmAllUnderstandingChapters(
            @PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(
                briefUnderstandingService.confirmAllChapters(
                        planId, tenantContext.getUserId())));
    }

    @Operation(summary = "Reopen one chapter of the Brief Understanding")
    @DeleteMapping("/{planId}/understanding/chapters/{chapterId}/confirm")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<BriefUnderstandingResponse>> unconfirmUnderstandingChapter(
            @PathVariable UUID planId,
            @PathVariable String chapterId) {
        return ResponseEntity.ok(ApiResponse.success(
                briefUnderstandingService.unconfirmChapter(planId, chapterId)));
    }

    @Operation(summary = "Get the latest client review status for the Understanding of the Brief")
    @GetMapping("/{planId}/understanding/review-status")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'READ')")
    public ResponseEntity<ApiResponse<BriefUnderstandingReviewStatusResponse>> getUnderstandingReviewStatus(
            @PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(
                briefUnderstandingReviewService.getReviewStatus(planId, tenantContext.getOrganizationId())));
    }

    @Operation(summary = "Initialize or regenerate the executable Planning Phase workspace")
    @PostMapping("/{planId}/generate")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<PlanningPlanGeneration>> generatePlan(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.generatePlan(planId)));
    }

    /** Returns the planner-facing state of the Coordination generation proposal. */
    @Operation(summary = "Get the current Coordination proposal status")
    @GetMapping("/{planId}/coordination/proposal/status")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'READ')")
    public ResponseEntity<ApiResponse<CoordinationProposalStatusResponse>> getCoordinationProposalStatus(
            @PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(CoordinationProposalStatusResponse.from(
                planGenerationService.coordinationProposalStatus(planId))));
    }

    /** Loads the saved Coordination proposal for review without regenerating it. */
    @Operation(summary = "Get the current saved Coordination generation proposal")
    @GetMapping("/{planId}/coordination/proposal")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'READ')")
    public ResponseEntity<ApiResponse<PlanningPlanGeneration>> getCoordinationProposal(@PathVariable UUID planId) {
        return planGenerationService.currentCoordinationProposal(planId)
                .map(proposal -> ResponseEntity.ok(ApiResponse.success(proposal)))
                .orElseGet(() -> ResponseEntity.notFound().build());
    }

    /** Saves a generated Coordination proposal so planners can review it before commit. */
    @Operation(summary = "Preview and save the Coordination generation proposal")
    @PostMapping("/{planId}/coordination/proposal")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<PlanningPlanGeneration>> proposeCoordinationPlan(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.proposeCoordinationPlan(planId)));
    }

    /** Commits the reviewed Coordination proposal into real service and task rows. */
    @Operation(summary = "Commit the reviewed Coordination generation proposal")
    @PostMapping("/{planId}/coordination/commit")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<PlanningPlanGeneration>> commitCoordinationPlan(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.commitCoordinationPlan(planId)));
    }

    @Operation(summary = "Get Planning Phase dashboard snapshot")
    @GetMapping("/{planId}/dashboard-snapshot")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'READ')")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse>> getDashboardSnapshot(
            @PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(dashboardSnapshotService.getByPlanId(planId)));
    }

    @Operation(summary = "Get Planning Phase dashboard snapshot for an event (UUID or slug)")
    @GetMapping("/events/{eventId}/dashboard-snapshot")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse>> getDashboardSnapshotByEvent(
            @PathVariable String eventId) {
        Event event = eventService.findEventByIdOrSlug(eventId);
        return ResponseEntity.ok(ApiResponse.success(dashboardSnapshotService.getByEventId(event.getId())));
    }

    @Operation(summary = "Approve the Planning Phase plan")
    @PostMapping("/{planId}/approve")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<CorporateEventPlanResponse>> approvePlan(@PathVariable UUID planId) {
        return ResponseEntity
                .ok(ApiResponse.success(CorporateEventPlanResponse.from(planGenerationService.approvePlan(planId))));
    }

    /**
     * Lists catalog services a capability can still add, excluding ones already
     * on the plan.
     *
     * Keyed by capability rather than by a lane slug: the lane layer is gone, and
     * a capability is a fixed enum heading, so there is no create/update/archive
     * counterpart to this — the seven headings always exist. That is why the
     * workstream CRUD endpoints that used to sit here were removed outright
     * rather than renamed.
     */
    @Operation(summary = "Get available catalog services for a capability (excludes already-added)")
    @GetMapping("/{planId}/catalog/capability/{capability}")
    public ResponseEntity<ApiResponse<CapabilityCatalogResponse>> getAvailableCapabilityServices(
            @PathVariable UUID planId, @PathVariable EventCapability capability) {
        return ResponseEntity
                .ok(ApiResponse.success(planGenerationService.getAvailableCapabilityServices(planId, capability)));
    }

    /** Lists every capability with its catalog services and current plan state. */
    @Operation(summary = "Get the capability catalog for the plan")
    @GetMapping("/{planId}/catalog/capabilities")
    public ResponseEntity<ApiResponse<CapabilityCatalogListResponse>> getCapabilityCatalog(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.getCapabilityCatalog(planId)));
    }

    @Operation(summary = "Add a catalog service under a capability")
    @PostMapping("/{planId}/catalog/capability/{capability}/add/{serviceSlug}")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<ServiceRequirement>> addCatalogService(
            @PathVariable UUID planId, @PathVariable EventCapability capability, @PathVariable String serviceSlug) {
        return ResponseEntity
                .ok(ApiResponse.success(planGenerationService.addCatalogService(planId, capability, serviceSlug)));
    }

    @Operation(summary = "Remove a catalog service from a capability")
    @DeleteMapping("/{planId}/catalog/capability/{capability}/remove/{serviceSlug}")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<Void> removeCatalogService(
            @PathVariable UUID planId, @PathVariable EventCapability capability, @PathVariable String serviceSlug) {
        planGenerationService.removeCatalogService(planId, capability, serviceSlug);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Get required services for the plan")
    @GetMapping("/{planId}/services")
    public ResponseEntity<ApiResponse<List<ServiceRequirement>>> getServices(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.getServiceRequirements(planId)));
    }

    @Operation(summary = "Update timing for a service requirement")
    @PatchMapping("/services/{serviceRequirementId}/timing")
    @PreAuthorize("@eventPerms.canServiceAction(#serviceRequirementId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<ServiceRequirement>> updateServiceRequirementTiming(
            @PathVariable UUID serviceRequirementId,
            @Valid @RequestBody UpdateServiceRequirementTimingRequest request) {
        return ResponseEntity.ok(ApiResponse
                .success(planGenerationService.updateServiceRequirementTiming(serviceRequirementId, request.timing())));
    }

    @Operation(summary = "Update service requirement fields")
    @PatchMapping("/services/{serviceRequirementId}")
    @PreAuthorize("@eventPerms.canServiceAction(#serviceRequirementId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<ServiceRequirement>> updateServiceRequirement(
            @PathVariable UUID serviceRequirementId, @RequestBody Map<String, Object> fields) {
        return ResponseEntity.ok(ApiResponse
                .success(planGenerationService.updateServiceRequirementFields(serviceRequirementId, fields)));
    }

    @Operation(summary = "Add a service requirement under a capability")
    @PostMapping("/{planId}/services")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<ServiceRequirement>> createServiceRequirement(
            @PathVariable UUID planId, @Valid @RequestBody CreateServiceRequirementRequest request) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.createServiceRequirement(
                planId, request.serviceName(), request.capabilityType(), request.priority(),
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
            @PathVariable UUID planId, @PathVariable UUID serviceId) {
        return ResponseEntity
                .ok(ApiResponse.success(planGenerationService.duplicateServiceRequirement(planId, serviceId)));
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
            @PathVariable UUID planId, @Valid @RequestBody CreatePlanningDependencyRequest request) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.createDependencyEdge(
                planId, request.upstreamServiceId(), request.downstreamServiceId(),
                request.dependencyType(), request.isBlocking(), request.critical(), request.reason())));
    }

    @Operation(summary = "Delete a planning dependency edge")
    @DeleteMapping("/{planId}/dependencies/{dependencyId}")
    @PreAuthorize("@eventPerms.canByPlan(#planId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<Void>> deleteDependency(@PathVariable UUID planId,
            @PathVariable UUID dependencyId) {
        planGenerationService.deleteDependencyEdge(planId, dependencyId);
        return ResponseEntity.noContent().build();
    }

    @Operation(summary = "Get risk items for the plan")
    @GetMapping("/{planId}/risks")
    public ResponseEntity<ApiResponse<List<RiskItem>>> getRisks(@PathVariable UUID planId) {
        return ResponseEntity.ok(ApiResponse.success(planGenerationService.getRiskItems(planId)));
    }
}
