package org.i19n.eventorch.modules.event.planning.interfaces;

import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.EventService;
import org.i19n.eventorch.modules.event.planning.application.planning.PlanningIssueAssignmentService;
import org.i19n.eventorch.modules.event.planning.application.planning.PlanningIssueDueDateService;
import org.i19n.eventorch.modules.event.planning.application.planning.PlanningIssueResolutionService;
import org.i19n.eventorch.modules.event.planning.application.review.PlanningIssueEscalationService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.AssignPlanningIssueRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.EscalateIssueRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.SetPlanningIssueDueDateRequest;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanPatchResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningIssueEscalationStatus;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningIssueResolutionResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningIssueResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.ResolveIssueRequest;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}/planning-issues")
@RequiredArgsConstructor
public class PlanningIssueController {

    private final PlanningIssueResolutionService resolutionService;
    private final PlanningIssueAssignmentService assignmentService;
    private final PlanningIssueDueDateService dueDateService;
    private final PlanningIssueEscalationService escalationService;
    private final EventService eventService;
    private final TenantContext tenantContext;

    @GetMapping
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    @Operation(summary = "List all planning issues for an event")
    public ResponseEntity<ApiResponse<List<PlanningIssueResponse>>> listIssues(
        @PathVariable String eventId
    ) {
        UUID id = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.ok(ApiResponse.success(resolutionService.getIssues(id)));
    }

    @GetMapping("/open")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    @Operation(summary = "List open planning issues")
    public ResponseEntity<ApiResponse<List<PlanningIssueResponse>>> listOpenIssues(
        @PathVariable String eventId
    ) {
        UUID id = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.ok(ApiResponse.success(resolutionService.getOpenIssues(id)));
    }

    @PostMapping("/{issueId}/resolve")
    @PreAuthorize("@eventPerms.canResolvePlanningIssue(#eventId, #issueId)")
    @Operation(summary = "Resolve a planning issue with an answer")
    public ResponseEntity<ApiResponse<PlanningIssueResolutionResponse>> resolveIssue(
        @PathVariable String eventId,
        @PathVariable UUID issueId,
        @RequestBody ResolveIssueRequest request
    ) {
        UUID id = eventService.findEventByIdOrSlug(eventId).getId();
        var result = resolutionService.resolveIssue(
            id,
            issueId,
            request.answer(),
            request.applyToEventDetails(),
            tenantContext.getUserId().toString()
        );
        return ResponseEntity.ok(ApiResponse.success(new PlanningIssueResolutionResponse(
            result.issue(),
            result.appliedPatches().stream().map(PlanPatchResponse::from).toList(),
            result.remainingOpenIssues(),
            result.message()
        )));
    }

    /** Approves an answered question and applies its proposed Concept patches. */
    @PostMapping("/{issueId}/approve-answer")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<PlanningIssueResolutionResponse>> approveAnswer(
        @PathVariable String eventId,
        @PathVariable UUID issueId,
        @RequestParam(defaultValue = "false") boolean applyToEventDetails
    ) {
        UUID id = eventService.findEventByIdOrSlug(eventId).getId();
        var result = resolutionService.approveAnswer(
            id, issueId, tenantContext.getUserId().toString(), applyToEventDetails);
        return ResponseEntity.ok(ApiResponse.success(new PlanningIssueResolutionResponse(
            result.issue(),
            result.appliedPatches().stream().map(PlanPatchResponse::from).toList(),
            result.remainingOpenIssues(),
            result.message()
        )));
    }

    /** Rejects an answered question and returns it to the clarification queue. */
    @PostMapping("/{issueId}/reject-answer")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    public ResponseEntity<ApiResponse<PlanningIssueResponse>> rejectAnswer(
        @PathVariable String eventId,
        @PathVariable UUID issueId
    ) {
        UUID id = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.ok(ApiResponse.success(resolutionService.rejectAnswer(
            id, issueId, tenantContext.getUserId().toString())));
    }

    @PostMapping("/{issueId}/dismiss")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    @Operation(summary = "Dismiss a planning issue")
    public ResponseEntity<ApiResponse<PlanningIssueResponse>> dismissIssue(
        @PathVariable String eventId,
        @PathVariable UUID issueId
    ) {
        UUID id = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.ok(ApiResponse.success(
            resolutionService.dismissIssue(id, issueId, tenantContext.getUserId())
        ));
    }

    @PostMapping("/{issueId}/reopen")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'EDIT_CONCEPT')")
    @Operation(summary = "Reopen a resolved or dismissed planning issue")
    public ResponseEntity<ApiResponse<PlanningIssueResponse>> reopenIssue(
        @PathVariable String eventId,
        @PathVariable UUID issueId
    ) {
        UUID id = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.ok(ApiResponse.success(
            resolutionService.reopenIssue(id, issueId, tenantContext.getUserId())
        ));
    }

    @PostMapping("/{issueId}/escalate")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_RISKS')")
    @Operation(summary = "Escalate a planning issue to a client contact via email")
    public ResponseEntity<ApiResponse<PlanningIssueEscalationStatus>> escalateIssue(
        @PathVariable String eventId,
        @PathVariable UUID issueId,
        @RequestBody EscalateIssueRequest request
    ) {
        UUID id = eventService.findEventByIdOrSlug(eventId).getId();
        var status = escalationService.escalate(
            id, issueId, tenantContext.getUserId(), request.clientEmail(), request.clientName()
        );
        return ResponseEntity.ok(ApiResponse.success(status));
    }

    @GetMapping("/{issueId}/escalation-status")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    @Operation(summary = "Get the latest escalation status for a planning issue")
    public ResponseEntity<ApiResponse<PlanningIssueEscalationStatus>> getEscalationStatus(
        @PathVariable String eventId,
        @PathVariable UUID issueId
    ) {
        UUID id = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.ok(ApiResponse.success(escalationService.getLatestEscalation(id, issueId)));
    }

    @PutMapping("/{issueId}/assignee")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_RISKS')")
    @Operation(summary = "Assign a planning issue to an organization member")
    public ResponseEntity<ApiResponse<PlanningIssueResponse>> assignIssue(
        @PathVariable String eventId,
        @PathVariable UUID issueId,
        @RequestBody AssignPlanningIssueRequest request
    ) {
        UUID id = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.ok(ApiResponse.success(assignmentService.assign(
            id,
            issueId,
            request.assigneeId(),
            tenantContext.getOrganizationId(),
            tenantContext.getUserId()
        )));
    }

    @PatchMapping("/{issueId}/due-date")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_RISKS')")
    @Operation(summary = "Set or clear the due date on a planning issue")
    public ResponseEntity<ApiResponse<PlanningIssueResponse>> setDueDate(
        @PathVariable String eventId,
        @PathVariable UUID issueId,
        @RequestBody SetPlanningIssueDueDateRequest request
    ) {
        UUID id = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.ok(ApiResponse.success(
            dueDateService.setDueDate(
                id,
                issueId,
                request.dueDate(),
                tenantContext.getUserId()
            )));
    }

    @DeleteMapping("/{issueId}/assignee")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_RISKS')")
    @Operation(summary = "Remove the internal assignee from a planning issue")
    public ResponseEntity<ApiResponse<PlanningIssueResponse>> unassignIssue(
        @PathVariable String eventId,
        @PathVariable UUID issueId
    ) {
        UUID id = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.ok(ApiResponse.success(
            assignmentService.unassign(id, issueId, tenantContext.getUserId())
        ));
    }
}
