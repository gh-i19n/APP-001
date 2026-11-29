package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.CoordinationDependencyWorkflowService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationCommercialRequests;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationDependencySuggestionResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/** Exposes event-wide dependency setup without widening package-scoped authority. */
@RestController
@RequestMapping("/api/v1/events/{eventId}/coordination")
@RequiredArgsConstructor
public class CoordinationDependencyController {

    private final CoordinationDependencyWorkflowService workflowService;

    /** Generates a saved draft for planner review. */
    @PostMapping("/dependency-suggestions")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_DEPENDENCIES')")
    public ResponseEntity<ApiResponse<CoordinationDependencySuggestionResponse>> generate(
        @PathVariable String eventId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationDependencySuggestionResponse.from(workflowService.generate(eventId))));
    }

    /** Reloads the current draft after navigation or refresh. */
    @GetMapping("/dependency-suggestions")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_DEPENDENCIES')")
    public ResponseEntity<ApiResponse<CoordinationDependencySuggestionResponse>> getSuggestions(
        @PathVariable String eventId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationDependencySuggestionResponse.from(workflowService.getSuggestions(eventId))));
    }

    /** Applies only reviewed selections from the saved draft. */
    @PostMapping("/dependency-suggestions/apply")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_DEPENDENCIES')")
    public ResponseEntity<ApiResponse<Void>> apply(
        @PathVariable String eventId,
        @Valid @RequestBody CoordinationCommercialRequests.ApplyDependencySuggestions request
    ) {
        workflowService.applySuggestions(eventId, request.toCommands());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    /** Defers, starts, or completes manual setup. */
    @PatchMapping("/dependency-setup")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_DEPENDENCIES')")
    public ResponseEntity<ApiResponse<Void>> setStatus(
        @PathVariable String eventId,
        @Valid @RequestBody CoordinationCommercialRequests.SetDependencySetupStatus request
    ) {
        workflowService.setStatus(eventId, request.status());
        return ResponseEntity.ok(ApiResponse.success(null));
    }
}
