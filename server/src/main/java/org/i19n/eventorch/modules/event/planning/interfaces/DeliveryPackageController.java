package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.CoordinationCommercialQueryService;
import org.i19n.eventorch.modules.event.planning.application.BaselineCoordinationService;
import org.i19n.eventorch.modules.event.planning.application.DeliveryPackageCommandService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationCommercialMutationResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationCommercialRequests;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationCommercialWorkspaceResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationBaselineResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/**
 * Exposes the package-centred Coordination workspace and package lifecycle
 * commands without performing orchestration in HTTP handlers.
 */
@RestController
@RequestMapping("/api/v1/events/{eventId}/coordination")
@RequiredArgsConstructor
public class DeliveryPackageController {

    private final CoordinationCommercialQueryService queryService;
    private final DeliveryPackageCommandService commandService;
    private final BaselineCoordinationService baselineService;

    /** Returns the complete package-centred Coordination workspace. */
    @GetMapping("/workspace")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'READ')")
    public ResponseEntity<ApiResponse<CoordinationCommercialWorkspaceResponse>> getWorkspace(
        @PathVariable String eventId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialWorkspaceResponse.from(
                queryService.getWorkspace(eventId))));
    }

    /** Creates one accountable delivery outcome. */
    @PostMapping("/packages")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Package>> create(
        @PathVariable String eventId,
        @Valid @RequestBody CoordinationCommercialRequests.CreatePackage request
    ) {
        var command = new DeliveryPackageCommandService.CreatePackageCommand(
            request.name(), request.outcome(), request.scope(), request.deliveryStrategy(),
            request.budgetTreatment(), request.reportingCategory(), request.sourceType(),
            request.sourceReference(), request.targetStartDate(), request.targetEndDate(),
            request.accountableTeamMemberId());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            CoordinationCommercialMutationResponse.Package.from(
                commandService.create(eventId, command))));
    }

    /** Adds or replaces a package accountability relationship. */
    @PostMapping("/packages/{packageId}/assignments")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Package>> assign(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody CoordinationCommercialRequests.AssignPackage request
    ) {
        var command = new DeliveryPackageCommandService.AssignPackageCommand(
            request.teamMemberId(), request.role());
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Package.from(
                commandService.assign(eventId, packageId, command))));
    }

    /** Advances package business lifecycle after its invariants pass. */
    @PatchMapping("/packages/{packageId}/status")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Package>> transition(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody CoordinationCommercialRequests.TransitionPackage request
    ) {
        var command = new DeliveryPackageCommandService.TransitionPackageCommand(
            request.status());
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Package.from(
                commandService.transition(eventId, packageId, command))));
    }

    /** Changes package health without moving lifecycle state. */
    @PatchMapping("/packages/{packageId}/health")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'EDIT_PLAN')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Package>> setHealth(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody CoordinationCommercialRequests.SetPackageHealth request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Package.from(
                commandService.setHealth(eventId, packageId, request.health()))));
    }

    /** Freezes the ready package portfolio as the next Coordination baseline. */
    @PostMapping("/baseline")
    @PreAuthorize("@eventPerms.canByEventIdOrSlug(#eventId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<CoordinationBaselineResponse>> baseline(
        @PathVariable String eventId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationBaselineResponse.from(baselineService.baseline(eventId))));
    }
}
