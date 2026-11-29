package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.DeliveryPackageCommandService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationCommercialMutationResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationCommercialRequests;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

/** Exposes package decision commands to authorized package managers. */
@RestController
@RequestMapping("/api/v1/events/{eventId}/coordination")
@RequiredArgsConstructor
public class PackageDecisionController {

    private final DeliveryPackageCommandService commandService;

    /** Opens one dated decision inside the package coordination workspace. */
    @PostMapping("/packages/{packageId}/decisions")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_PACKAGE')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Decision>>
    createDecision(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody CoordinationCommercialRequests.CreatePackageDecision request
    ) {
        var command = new DeliveryPackageCommandService.CreateDecisionCommand(
            request.title(), request.context(), request.ownerPackageMemberId(), request.dueDate());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            CoordinationCommercialMutationResponse.Decision.from(
                commandService.createDecision(eventId, packageId, command))));
    }

    /** Reassigns one unresolved decision within the package team. */
    @PatchMapping("/packages/{packageId}/decisions/{decisionId}/owner")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_PACKAGE')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Decision>>
    assignDecisionOwner(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID decisionId,
        @Valid @RequestBody CoordinationCommercialRequests.AssignPackageDecisionOwner request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Decision.from(
                commandService.assignDecisionOwner(
                    eventId, packageId, decisionId, request.ownerPackageMemberId()))));
    }

    /** Records the outcome of an open package decision. */
    @PostMapping("/packages/{packageId}/decisions/{decisionId}/decide")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_PACKAGE')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Decision>>
    decide(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID decisionId,
        @Valid @RequestBody CoordinationCommercialRequests.ResolvePackageDecision request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Decision.from(
                commandService.resolveDecision(
                    eventId, packageId, decisionId,
                    org.i19n.eventorch.modules.event.planning.domain.enums.PackageDecisionStatus.DECIDED,
                    request.resolution()))));
    }

    /** Waives an obsolete decision while retaining the planner's reason. */
    @PostMapping("/packages/{packageId}/decisions/{decisionId}/waive")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_PACKAGE')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Decision>>
    waiveDecision(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID decisionId,
        @Valid @RequestBody CoordinationCommercialRequests.ResolvePackageDecision request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Decision.from(
                commandService.resolveDecision(
                    eventId, packageId, decisionId,
                    org.i19n.eventorch.modules.event.planning.domain.enums.PackageDecisionStatus.WAIVED,
                    request.resolution()))));
    }

}
