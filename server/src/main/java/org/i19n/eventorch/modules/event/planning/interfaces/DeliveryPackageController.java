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
                commandService.create(eventId, toCreateCommand(request)))));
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
                    eventId, packageId, toTemplateContentsCommand(request)))));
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
            request.criticality(), request.reason(), request.ownerPackageMemberId());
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
                request.predecessorServiceId(), request.successorServiceId(), request.reason()));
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

    /** Reassigns dependency follow-through within its enabling package team. */
    @PatchMapping("/packages/{packageId}/dependencies/{dependencyId}/owner")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_PACKAGE')")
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
                commandService.setDependencyStatus(eventId, dependencyId, request.status()))));
    }

    /** Freezes the executable plan and moves the event into Control atomically. */
    @PostMapping("/handover")
    @PreAuthorize("@eventPerms.canEventAction(#eventId, 'APPROVE_PLAN')")
    public ResponseEntity<ApiResponse<EventResponse>> handover(@PathVariable String eventId) {
        return ResponseEntity.ok(ApiResponse.success(
            EventResponse.from(handoverService.handover(eventId))));
    }

    /** Maps the package request and its reviewed template children to one command. */
    private DeliveryPackageCommandService.CreatePackageCommand toCreateCommand(
        CoordinationCommercialRequests.CreatePackage request
    ) {
        var contents = toTemplateContentsCommand(
            new CoordinationCommercialRequests.ApplyTemplateContents(
                request.budgetPurposes(),
                request.providerServices(),
                request.deliverables(),
                request.tasks()
            )
        );
        return new DeliveryPackageCommandService.CreatePackageCommand(
            request.name(), request.outcome(), request.scope(), request.deliveryStrategy(),
            request.budgetTreatment(), request.reportingCategory(), request.sourceType(),
            request.sourceReference(), request.targetStartDate(), request.targetEndDate(),
            request.scheduleWindow(), request.accountableTeamMemberId(), contents.budgetPurposes(),
            contents.providerServices(), contents.deliverables(), contents.tasks()
        );
    }

    /** Maps optional template lists to non-null command collections. */
    private DeliveryPackageCommandService.TemplateContentsCommand toTemplateContentsCommand(
        CoordinationCommercialRequests.ApplyTemplateContents request
    ) {
        return new DeliveryPackageCommandService.TemplateContentsCommand(
            request.budgetPurposes() == null ? java.util.List.of() : request.budgetPurposes().stream()
                .map(item -> new DeliveryPackageCommandService.InitialBudgetPurpose(
                    item.label(), item.amount())).toList(),
            request.providerServices() == null ? java.util.List.of() : request.providerServices().stream()
                .map(item -> new DeliveryPackageCommandService.InitialProviderService(
                    item.name(), item.brief(), item.estimatedAmount(), item.completionCheck(),
                    initialDeliverables(item.deliverables()))).toList(),
            initialDeliverables(request.deliverables()),
            request.tasks() == null ? java.util.List.of() : request.tasks().stream()
                .map(item -> new DeliveryPackageCommandService.InitialTask(item.title())).toList()
        );
    }

    private java.util.List<DeliveryPackageCommandService.InitialDeliverable> initialDeliverables(
        java.util.List<CoordinationCommercialRequests.InitialDeliverable> deliverables
    ) {
        return deliverables == null ? java.util.List.of() : deliverables.stream()
            .map(item -> new DeliveryPackageCommandService.InitialDeliverable(
                item.name(), item.description(), item.acceptanceCriteria())).toList();
    }
}
