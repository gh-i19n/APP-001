package org.i19n.eventorch.modules.event.interfaces;

import io.swagger.v3.oas.annotations.Operation;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.EventService;
import org.i19n.eventorch.modules.event.application.planning.PlanningIssueResolutionService;
import org.i19n.eventorch.modules.event.interfaces.dto.PlanPatchResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.PlanningIssueResolutionResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.PlanningIssueResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.ResolveIssueRequest;
import org.i19n.eventorch.shared.dto.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}/planning-issues")
@RequiredArgsConstructor
public class PlanningIssueController {

    private final PlanningIssueResolutionService resolutionService;
    private final EventService eventService;

    @GetMapping
    @Operation(summary = "List all planning issues for an event")
    public ResponseEntity<ApiResponse<List<PlanningIssueResponse>>> listIssues(
        @PathVariable String eventId
    ) {
        UUID id = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.ok(ApiResponse.success(resolutionService.getIssues(id)));
    }

    @GetMapping("/open")
    @Operation(summary = "List open planning issues")
    public ResponseEntity<ApiResponse<List<PlanningIssueResponse>>> listOpenIssues(
        @PathVariable String eventId
    ) {
        UUID id = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.ok(ApiResponse.success(resolutionService.getOpenIssues(id)));
    }

    @PostMapping("/{issueId}/resolve")
    @Operation(summary = "Resolve a planning issue with an answer")
    public ResponseEntity<ApiResponse<PlanningIssueResolutionResponse>> resolveIssue(
        @PathVariable String eventId,
        @PathVariable UUID issueId,
        @RequestBody ResolveIssueRequest request
    ) {
        UUID id = eventService.findEventByIdOrSlug(eventId).getId();
        var result = resolutionService.resolveIssue(id, issueId, request.answer(), "planner");
        return ResponseEntity.ok(ApiResponse.success(new PlanningIssueResolutionResponse(
            result.issue(),
            result.appliedPatches().stream().map(PlanPatchResponse::from).toList(),
            result.remainingOpenIssues(),
            result.message()
        )));
    }

    @PostMapping("/{issueId}/dismiss")
    @Operation(summary = "Dismiss a planning issue")
    public ResponseEntity<ApiResponse<PlanningIssueResponse>> dismissIssue(
        @PathVariable String eventId,
        @PathVariable UUID issueId
    ) {
        UUID id = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.ok(ApiResponse.success(resolutionService.dismissIssue(id, issueId)));
    }

    @PostMapping("/{issueId}/reopen")
    @Operation(summary = "Reopen a resolved or dismissed planning issue")
    public ResponseEntity<ApiResponse<PlanningIssueResponse>> reopenIssue(
        @PathVariable String eventId,
        @PathVariable UUID issueId
    ) {
        UUID id = eventService.findEventByIdOrSlug(eventId).getId();
        return ResponseEntity.ok(ApiResponse.success(resolutionService.reopenIssue(id, issueId)));
    }
}
