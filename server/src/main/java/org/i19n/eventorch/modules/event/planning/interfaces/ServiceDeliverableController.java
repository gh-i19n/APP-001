package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.planning.DeliverableService;
import org.i19n.eventorch.modules.event.planning.domain.planning.Deliverable;
import org.i19n.eventorch.modules.event.planning.interfaces.dto.PlanningDashboardSnapshotResponse;
import org.i19n.eventorch.shared.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/planning/services/{serviceId}/deliverables")
@RequiredArgsConstructor
public class ServiceDeliverableController {

    private final DeliverableService deliverableService;

    public record CreateDeliverableRequest(
        @NotBlank String description,
        String dueDate,
        String assignedTo,
        String acceptanceCriteria
    ) {}

    @GetMapping
    @PreAuthorize("@eventPerms.canByServiceRequirementId(#serviceId, 'READ')")
    public ResponseEntity<ApiResponse<List<PlanningDashboardSnapshotResponse.DeliverableItem>>> listDeliverables(
        @PathVariable UUID serviceId
    ) {
        List<PlanningDashboardSnapshotResponse.DeliverableItem> items = deliverableService
            .listByServiceRequirement(serviceId).stream()
            .map(this::toResponse)
            .toList();
        return ResponseEntity.ok(ApiResponse.success(items));
    }

    @PostMapping
    @PreAuthorize("@eventPerms.canServiceAction(#serviceId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse.DeliverableItem>> createDeliverable(
        @PathVariable UUID serviceId,
        @Valid @RequestBody CreateDeliverableRequest request
    ) {
        LocalDate dueDate = request.dueDate() != null ? LocalDate.parse(request.dueDate()) : null;
        Deliverable d = deliverableService.create(serviceId, request.description(), dueDate,
            request.assignedTo(), request.acceptanceCriteria());
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(toResponse(d)));
    }

    @PatchMapping("/{deliverableId}")
    @PreAuthorize("@eventPerms.canServiceAction(#serviceId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse.DeliverableItem>> updateDeliverable(
        @PathVariable UUID serviceId,
        @PathVariable UUID deliverableId,
        @RequestBody CreateDeliverableRequest request
    ) {
        LocalDate dueDate = request.dueDate() != null ? LocalDate.parse(request.dueDate()) : null;
        Deliverable d = deliverableService.update(deliverableId, request.description(), dueDate,
            request.assignedTo(), request.acceptanceCriteria(), null);
        return ResponseEntity.ok(ApiResponse.success(toResponse(d)));
    }

    @DeleteMapping("/{deliverableId}")
    @PreAuthorize("@eventPerms.canServiceAction(#serviceId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<Void>> deleteDeliverable(
        @PathVariable UUID serviceId,
        @PathVariable UUID deliverableId
    ) {
        deliverableService.delete(deliverableId);
        return ResponseEntity.noContent().build();
    }

    private PlanningDashboardSnapshotResponse.DeliverableItem toResponse(Deliverable d) {
        return new PlanningDashboardSnapshotResponse.DeliverableItem(
            d.getId(), d.getServiceRequirementId(), d.getDescription(),
            d.getStatus(), d.getDueDate(), d.getAssignedTo(),
            d.getAcceptanceCriteria(), d.getSortOrder(),
            d.getCreatedAt(), d.getUpdatedAt());
    }
}
