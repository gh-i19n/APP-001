package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.EventPermissions;
import org.i19n.eventorch.modules.event.planning.application.PackageDeliveryService;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationCommercialMutationResponse;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.CoordinationCommercialRequests;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;
import java.util.List;

/**
 * Translates package provider, deliverable, and task HTTP commands without
 * mixing their independent state machines in the controller.
 */
@RestController
@RequestMapping("/api/v1/events/{eventId}/coordination/packages/{packageId}")
@RequiredArgsConstructor
public class PackageDeliveryController {

    private final PackageDeliveryService deliveryService;
    private final EventPermissions eventPermissions;

    /** Opens an external provider relationship beneath the package. */
    @PostMapping("/service-engagements")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Engagement>> engage(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody CoordinationCommercialRequests.CreateEngagement request
    ) {
        var command = new PackageDeliveryService.CreateEngagementCommand(
            request.name(), request.brief(), request.completionCheck(),
            request.sourcingRoute(),
            request.estimatedAmount(), null, null,
            request.coordinatorPackageMemberId(), request.targetDeliveryDate(), request.scheduleWindow(),
            serviceDeliverables(request.deliverables()));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            CoordinationCommercialMutationResponse.Engagement.from(
                deliveryService.createEngagement(eventId, packageId, command))));
    }

    /** Corrects provider-service detail without touching its lifecycle status. */
    @PatchMapping("/service-engagements/{engagementId}")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Engagement>> updateEngagement(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID engagementId,
        @Valid @RequestBody CoordinationCommercialRequests.UpdateEngagement request
    ) {
        if (request.deliverables() != null) {
            for (var deliverable : request.deliverables()) {
                if (deliverable.id() != null && !eventPermissions.canEditDeliverable(
                    eventId, packageId, deliverable.id())) {
                    throw new AccessDeniedException("Cannot edit this service deliverable.");
                }
            }
        }
        var command = new PackageDeliveryService.UpdateEngagementCommand(
            request.name(), request.brief(), request.completionCheck(),
            request.sourcingRoute(),
            request.estimatedAmount(),
            request.coordinatorPackageMemberId(), request.targetDeliveryDate(), request.scheduleWindow(),
            serviceDeliverables(request.deliverables()));
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Engagement.from(
                deliveryService.updateEngagement(eventId, packageId, engagementId, command))));
    }

    private List<PackageDeliveryService.ServiceDeliverableCommand> serviceDeliverables(
        List<CoordinationCommercialRequests.ServiceDeliverable> deliverables
    ) {
        if (deliverables == null) return null;
        return deliverables.stream().map(item -> new PackageDeliveryService.ServiceDeliverableCommand(
            item.id(), item.name(), item.description(), item.acceptanceCriteria(),
            item.ownerPackageMemberId(), item.dueDate(), item.timingProfile(),
            item.deemedAcceptanceEnabled(), item.deemedAcceptanceDays())).toList();
    }

    /** Assigns the internal coordinator without rewriting other service details. */
    @PatchMapping("/service-engagements/{engagementId}/coordinator")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Engagement>>
    assignCoordinator(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID engagementId,
        @Valid @RequestBody CoordinationCommercialRequests.AssignEngagementCoordinator request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Engagement.from(
                deliveryService.assignEngagementCoordinator(
                    eventId, packageId, engagementId, request.coordinatorPackageMemberId()))));
    }

    /** Advances one provider relationship without changing package lifecycle. */
    @PatchMapping("/service-engagements/{engagementId}/status")
    @PreAuthorize("@eventPerms.canSourceService(#eventId, #packageId, #engagementId)")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Engagement>> transition(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID engagementId,
        @Valid @RequestBody CoordinationCommercialRequests.TransitionEngagement request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Engagement.from(
                deliveryService.transitionEngagement(
                    eventId, packageId, engagementId, request.status()))));
    }

    @PatchMapping("/service-engagements/{engagementId}/sourcing-route")
    @PreAuthorize("@eventPerms.canSourceService(#eventId, #packageId, #engagementId)")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Engagement>> chooseSourcingRoute(
        @PathVariable String eventId, @PathVariable UUID packageId, @PathVariable UUID engagementId,
        @Valid @RequestBody CoordinationCommercialRequests.ChooseSourcingRoute request
    ) {
        return ResponseEntity.ok(ApiResponse.success(CoordinationCommercialMutationResponse.Engagement.from(
            deliveryService.chooseSourcingRoute(eventId, packageId, engagementId, request.route()))));
    }

    @PatchMapping("/service-engagements/{engagementId}/confirm-arrangement")
    @PreAuthorize("@eventPerms.canSourceService(#eventId, #packageId, #engagementId)")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Engagement>> confirmArrangement(
        @PathVariable String eventId, @PathVariable UUID packageId, @PathVariable UUID engagementId,
        @Valid @RequestBody CoordinationCommercialRequests.ConfirmArrangement request
    ) {
        return ResponseEntity.ok(ApiResponse.success(CoordinationCommercialMutationResponse.Engagement.from(
            deliveryService.confirmArrangement(eventId, packageId, engagementId, request.reference()))));
    }

    /** Accepts a completed service that has no separate linked deliverables. */
    @PostMapping("/service-engagements/{engagementId}/accept-completion")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'ACCEPT_PACKAGE_OUTPUT')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Engagement>>
    acceptServiceCompletion(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID engagementId,
        @Valid @RequestBody CoordinationCommercialRequests.AcceptServiceCompletion request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Engagement.from(
                deliveryService.acceptServiceCompletion(
                    eventId, packageId, engagementId, request.completionNote()))));
    }

    /** Cancels a provider need and records the planner's reason. */
    @PostMapping("/service-engagements/{engagementId}/cancel")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Engagement>> cancel(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID engagementId,
        @Valid @RequestBody CoordinationCommercialRequests.CancelEngagement request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Engagement.from(
                deliveryService.cancelEngagement(
                    eventId, packageId, engagementId, request.reason()))));
    }

    /** Defines an inspectable output and its acceptance standard. */
    @PostMapping("/deliverables")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Deliverable>> deliver(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody CoordinationCommercialRequests.CreateDeliverable request
    ) {
        var command = new PackageDeliveryService.CreateDeliverableCommand(
            request.serviceEngagementId(), request.name(), request.description(),
            request.acceptanceCriteria(), request.ownerPackageMemberId(), request.dueDate(),
            request.timingProfile(), request.deemedAcceptanceEnabled(), request.deemedAcceptanceDays());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            CoordinationCommercialMutationResponse.Deliverable.from(
                deliveryService.createDeliverable(eventId, packageId, command))));
    }

    /** Corrects an unfinished output without changing its lifecycle status. */
    @PatchMapping("/deliverables/{deliverableId}")
    @PreAuthorize("@eventPerms.canEditDeliverable(#eventId, #packageId, #deliverableId)")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Deliverable>> updateDeliverable(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID deliverableId,
        @Valid @RequestBody CoordinationCommercialRequests.UpdateDeliverable request
    ) {
        var command = new PackageDeliveryService.UpdateDeliverableCommand(
            request.serviceEngagementId(), request.name(), request.description(),
            request.acceptanceCriteria(), request.ownerPackageMemberId(), request.dueDate(),
            request.timingProfile(), request.deemedAcceptanceEnabled(), request.deemedAcceptanceDays());
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Deliverable.from(
                deliveryService.updateDeliverable(eventId, packageId, deliverableId, command))));
    }

    /** Removes an unstarted output from an editable package and records the action. */
    @DeleteMapping("/deliverables/{deliverableId}")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<Void> removeDeliverable(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID deliverableId
    ) {
        deliveryService.removeDraftDeliverable(eventId, packageId, deliverableId);
        return ResponseEntity.noContent().build();
    }

    /** Reassigns preparation of one unfinished output within the package team. */
    @PatchMapping("/deliverables/{deliverableId}/owner")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Deliverable>> assignDeliverableOwner(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID deliverableId,
        @Valid @RequestBody CoordinationCommercialRequests.AssignDeliverableOwner request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Deliverable.from(
                deliveryService.assignDeliverableOwner(
                    eventId,
                    packageId,
                    deliverableId,
                    request.ownerPackageMemberId()
                )
            )
        ));
    }

    /** Explicitly accepts one package output. */
    @PostMapping("/deliverables/{deliverableId}/accept")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'ACCEPT_PACKAGE_OUTPUT')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Deliverable>> accept(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID deliverableId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Deliverable.from(
                deliveryService.acceptDeliverable(eventId, packageId, deliverableId))));
    }

    /** Starts work on an output for its assigned owner. */
    @PostMapping("/deliverables/{deliverableId}/start")
    @PreAuthorize("@eventPerms.ownsDeliverable(#eventId, #packageId, #deliverableId)")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Deliverable>> start(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID deliverableId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Deliverable.from(
                deliveryService.startDeliverable(eventId, packageId, deliverableId))));
    }

    /** Records the provider's submission of one output for review. */
    @PostMapping("/deliverables/{deliverableId}/submit")
    @PreAuthorize("@eventPerms.ownsDeliverable(#eventId, #packageId, #deliverableId)")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Deliverable>> submit(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID deliverableId
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Deliverable.from(
                deliveryService.submitDeliverable(eventId, packageId, deliverableId))));
    }

    /** Sends one submitted output back for rework with a reason. */
    @PostMapping("/deliverables/{deliverableId}/request-changes")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'ACCEPT_PACKAGE_OUTPUT')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Deliverable>> requestChanges(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID deliverableId,
        @Valid @RequestBody CoordinationCommercialRequests.RequestDeliverableChanges request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Deliverable.from(
                deliveryService.requestDeliverableChanges(
                    eventId, packageId, deliverableId, request.reason()))));
    }

    /** Waives one output that is no longer required, with a reason. */
    @PostMapping("/deliverables/{deliverableId}/waive")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'ACCEPT_PACKAGE_OUTPUT')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Deliverable>> waive(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @PathVariable UUID deliverableId,
        @Valid @RequestBody CoordinationCommercialRequests.WaiveDeliverable request
    ) {
        return ResponseEntity.ok(ApiResponse.success(
            CoordinationCommercialMutationResponse.Deliverable.from(
                deliveryService.waiveDeliverable(
                    eventId, packageId, deliverableId, request.reason()))));
    }

    /** Creates a person-level planning action beneath the package. */
    @PostMapping("/tasks")
    @PreAuthorize("@eventPerms.canPackageAction(#eventId, #packageId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<CoordinationCommercialMutationResponse.Task>> task(
        @PathVariable String eventId,
        @PathVariable UUID packageId,
        @Valid @RequestBody CoordinationCommercialRequests.CreateTask request
    ) {
        var command = new PackageDeliveryService.CreatePackageTaskCommand(
            request.title(), request.description(), request.priority(),
            request.assignedPackageMemberId(), request.dueDate());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(
            CoordinationCommercialMutationResponse.Task.from(
                deliveryService.createTask(eventId, packageId, command))));
    }
}
