package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.CoordinationCommercialQueryService;
import org.i19n.eventorch.modules.event.planning.application.CoordinationControlHandoverService;
import org.i19n.eventorch.modules.event.planning.application.DeliveryPackageCommandService;
import org.i19n.eventorch.modules.event.planning.application.EventPermissions;
import org.i19n.eventorch.modules.event.planning.application.extraction.DeemedAcceptanceEvaluator;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationCommercialMutationResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationCommercialRequests;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationCommercialWorkspaceResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.EventResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PackageTemplateCommandMapper;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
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
    private final CoordinationControlHandoverService handoverService;
    private final DeemedAcceptanceEvaluator deemedAcceptanceEvaluator;
    private final EventPermissions eventPermissions;

    /** Returns the complete package-centred Coordination workspace. */
    @GetMapping("/workspace")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<CoordinationCommercialWorkspaceResponse>> getWorkspace(
        @PathVariable String eventId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialWorkspaceResponse.from(
                queryService.getWorkspace(eventId), deemedAcceptanceEvaluator,
                eventPermissions.canEventAction(eventId, "MANAGE_COMMERCIALS"))));
    }

    /** Returns only one package's workspace and its directly related records. */
    @GetMapping("/packages/{packageId}/workspace")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'VIEW_EVENT')")
    public ResponseEntity<ApiResponse<CoordinationCommercialWorkspaceResponse.PackageWorkspaceResponse>>
    getPackageWorkspace(
        @PathVariable String eventId,
        @PathVariable UUID packageId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialWorkspaceResponse.PackageWorkspaceResponse.from(
                queryService.getPackageWorkspace(eventId, packageId),
                deemedAcceptanceEvaluator)));
    }

    /** Creates one accountable delivery outcome. */
    @PostMapping("/packages")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'GOVERN_COORDINATION')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Package>> create(
        @PathVariable String eventId,
        @Valid @RequestBody CoordinationCommercialRequests.CreatePackage request
    ) {
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            CoordinationCommercialMutationResponse.Package.from(
                commandService.create(eventId, PackageTemplateCommandMapper.create(request)))));
    }

    /** Adds missing practical records to a package created by an older template. */
    @PostMapping("/packages/{packageId}/template-contents")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_PACKAGE')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Package>>
    applyTemplateContents(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody CoordinationCommercialRequests.ApplyTemplateContents request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Package.from(
                commandService.applyTemplateContents(
                    eventId, packageId, PackageTemplateCommandMapper.contents(request)))));
    }

    /** Adds or updates one member of the package operating team. */
    @PostMapping("/packages/{packageId}/team")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_PACKAGE_TEAM')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Package>> addTeamMember(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody CoordinationCommercialRequests.AddPackageTeamMember request
    ) {
        var command = new DeliveryPackageCommandService.AddPackageTeamMemberCommand(
            request.teamMemberId(), request.role(), request.responsibility());
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Package.from(
                commandService.addTeamMember(eventId, packageId, command))));
    }

    /** Advances package business lifecycle after its invariants pass. */
    @PatchMapping("/packages/{packageId}/status")
    @PreAuthorize("@eventPerms.canTransitionPackage(#eventId, #packageId, #request.status())")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Package>> transition(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody CoordinationCommercialRequests.TransitionPackage request
    ) {
        var command = new DeliveryPackageCommandService.TransitionPackageCommand(
            request.status(), request.note());
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Package.from(
                commandService.transition(eventId, packageId, command))));
    }

    /** Cancels package work while preserving its audit and commercial history. */
    @PostMapping("/packages/{packageId}/cancel")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'GOVERN_COORDINATION')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Package>> cancel(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody CoordinationCommercialRequests.CancelPackage request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Package.from(
                commandService.cancel(eventId, packageId, request.reason()))));
    }

    /** Permanently deletes only a draft with no substantive planning history. */
    @DeleteMapping("/packages/{packageId}")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'GOVERN_COORDINATION')")
    public ResponseEntity<ApiResponse<Void>> deleteDraft(
        @PathVariable String eventId,
        @PathVariable UUID packageId
    ) {
        commandService.deleteDraft(eventId, packageId);
        return ResponseEntity.noContent().build();
    }

    /** Changes package health without moving lifecycle state. */
    @PatchMapping("/packages/{packageId}/health")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_PACKAGE')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Package>> setHealth(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody CoordinationCommercialRequests.SetPackageHealth request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Package.from(
                commandService.setHealth(eventId, packageId, request.health(), request.reason()))));
    }

    /** Updates the package's delivery approach and funding treatment. */
    @PatchMapping("/packages/{packageId}/setup")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_PACKAGE')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Package>> updateSetup(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody CoordinationCommercialRequests.UpdatePackageSetup request
    ) {
        var command = new DeliveryPackageCommandService.UpdatePackageSetupCommand(
            request.deliveryStrategy(), request.budgetTreatment());
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Package.from(
                commandService.updateSetup(eventId, packageId, command))));
    }

    /** Places one package on the pre-event/event-day/post-event timeline. */
    @PatchMapping("/packages/{packageId}/schedule")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_PACKAGE')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Package>> schedule(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody CoordinationCommercialRequests.SchedulePackage request
    ) {
        var command = new DeliveryPackageCommandService.SchedulePackageCommand(
            request.targetStartDate(), request.targetEndDate(), request.scheduleWindow());
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Package.from(
                commandService.schedule(eventId, packageId, command))));
    }

    /** Creates one graph edge showing that a package blocks another package. */
    @PostMapping("/package-dependencies")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_DEPENDENCIES')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Dependency>>
    createDependency(
        @PathVariable String eventId,
        @Valid @RequestBody CoordinationCommercialRequests.CreatePackageDependency request
    ) {
        var command = new DeliveryPackageCommandService.CreateDependencyCommand(
            request.predecessorPackageId(), request.successorPackageId(),
            request.dependencyType(), request.lagDays(), request.blocking(),
            request.criticality(), request.reason(), request.ownerPackageMemberId(),
            request.handoff() == null ? null : request.handoff().toCommand());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            CoordinationCommercialMutationResponse.Dependency.from(
            commandService.createDependency(eventId, command))));
    }

    /** Creates a planner-owned service-to-service handoff. */
    @PostMapping("/service-dependencies")
    @PreAuthorize("@eventPerms.canManageServiceDependency(#eventId, #request.predecessorServiceId(), #request.successorServiceId())")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.ServiceDependencyResult>>
    createServiceDependency(
        @PathVariable String eventId,
        @Valid @RequestBody CoordinationCommercialRequests.CreateServiceDependency request
    ) {
        var result = commandService.createServiceDependency(
            eventId,
            new DeliveryPackageCommandService.CreateServiceDependencyCommand(
                request.predecessorServiceId(), request.successorServiceId(),
                request.blocking() == null || request.blocking(), request.reason(),
                request.handoff() == null ? null : request.handoff().toCommand()));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            CoordinationCommercialMutationResponse.ServiceDependencyResult.from(result)));
    }

    @PatchMapping("/service-dependencies/{dependencyId}/status")
    @PreAuthorize("@eventPerms.canManageServiceDependency(#eventId, #dependencyId)")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.ServiceDependencyResult>>
    setServiceDependencyStatus(
        @PathVariable String eventId,
        @PathVariable UUID dependencyId,
        @Valid @RequestBody CoordinationCommercialRequests.SetPackageDependencyStatus request
    ) {
        var result = commandService.setServiceDependencyStatus(
            eventId, dependencyId, request.status());
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.ServiceDependencyResult.from(result)));
    }

    @PatchMapping("/package-dependencies/{dependencyId}/review")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_DEPENDENCIES')")
    public ResponseEntity<ApiResponse<Void>> reviewPackageDependency(@PathVariable String eventId,
        @PathVariable UUID dependencyId, @Valid @RequestBody CoordinationCommercialRequests.ReviewDependency request) {
        commandService.reviewDependency(eventId, dependencyId, false, request.version(), request.blocking(), request.reason(), request.handoff().toCommand());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    @PatchMapping("/service-dependencies/{dependencyId}/review")
    @PreAuthorize("@eventPerms.canManageServiceDependency(#eventId, #dependencyId)")
    public ResponseEntity<ApiResponse<Void>> reviewServiceDependency(@PathVariable String eventId,
        @PathVariable UUID dependencyId, @Valid @RequestBody CoordinationCommercialRequests.ReviewDependency request) {
        commandService.reviewDependency(eventId, dependencyId, true, request.version(), request.blocking(), request.reason(), request.handoff().toCommand());
        return ResponseEntity.ok(ApiResponse.success(null));
    }

    /** Reassigns dependency follow-through within its enabling package team. */
    @PatchMapping("/packages/{packageId}/dependencies/{dependencyId}/owner")
    @PreAuthorize("@eventPerms.canAssignPackageDependencyOwner(#eventId, #packageId, #dependencyId)")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Dependency>>
    assignDependencyOwner(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID dependencyId,
        @Valid @RequestBody CoordinationCommercialRequests.AssignPackageDependencyOwner request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Dependency.from(
                commandService.assignDependencyOwner(
                    eventId, packageId, dependencyId, request.ownerPackageMemberId()))));
    }

    /** Marks a package graph edge active, satisfied, or waived without deleting history. */
    @PatchMapping("/package-dependencies/{dependencyId}/status")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'MANAGE_DEPENDENCIES')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Dependency>>
    setDependencyStatus(
        @PathVariable String eventId,
        @PathVariable UUID dependencyId,
        @Valid @RequestBody CoordinationCommercialRequests.SetPackageDependencyStatus request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Dependency.from(
                commandService.setDependencyStatus(
                    eventId, dependencyId, request.status(), request.fulfillmentNote()))));
    }

    /** Freezes the executable plan and moves the event into Control atomically. */
    @PostMapping("/handover")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<EventResponse>> handover(@PathVariable String eventId) {
        return ResponseEntity.ok(ApiResponse.success(
            EventResponse.from(handoverService.handover(eventId))));
    }

}
