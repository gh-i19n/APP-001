package org.i19n.eventorch.modules.event.planning.interfaces;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.planning.ServiceTaskService;
import org.i19n.eventorch.modules.event.planning.domain.planning.ServiceTask;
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
@RequestMapping("/api/v1/planning/services/{serviceId}/tasks")
@RequiredArgsConstructor
public class ServiceTaskController {

    private final ServiceTaskService serviceTaskService;

    public record CreateTaskRequest(
        @NotBlank String title,
        String description,
        String priority,
        UUID assignedTo,
        String dueDate
    ) {}

    @GetMapping
    @PreAuthorize("@eventPerms.canByServiceRequirementId(#serviceId, 'READ')")
    public ResponseEntity<ApiResponse<List<PlanningDashboardSnapshotResponse.TaskItem>>> listTasks(
        @PathVariable UUID serviceId
    ) {
        List<PlanningDashboardSnapshotResponse.TaskItem> items = serviceTaskService
            .listByServiceRequirement(serviceId).stream()
            .map(this::toResponse)
            .toList();
        return ResponseEntity.ok(ApiResponse.success(items));
    }

    @PostMapping
    @PreAuthorize("@eventPerms.canServiceAction(#serviceId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse.TaskItem>> createTask(
        @PathVariable UUID serviceId,
        @Valid @RequestBody CreateTaskRequest request
    ) {
        LocalDate dueDate = request.dueDate() != null ? LocalDate.parse(request.dueDate()) : null;
        ServiceTask t = serviceTaskService.create(serviceId, request.title(), request.description(),
            request.priority(), request.assignedTo(), dueDate);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(toResponse(t)));
    }

    @PatchMapping("/{taskId}")
    @PreAuthorize("@eventPerms.canServiceAction(#serviceId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<PlanningDashboardSnapshotResponse.TaskItem>> updateTask(
        @PathVariable UUID serviceId,
        @PathVariable UUID taskId,
        @RequestBody CreateTaskRequest request
    ) {
        LocalDate dueDate = request.dueDate() != null ? LocalDate.parse(request.dueDate()) : null;
        ServiceTask t = serviceTaskService.update(taskId, request.title(), request.description(),
            null, request.priority(), request.assignedTo(), dueDate);
        return ResponseEntity.ok(ApiResponse.success(toResponse(t)));
    }

    @DeleteMapping("/{taskId}")
    @PreAuthorize("@eventPerms.canServiceAction(#serviceId, 'MANAGE_ASSIGNED_DELIVERY')")
    public ResponseEntity<ApiResponse<Void>> deleteTask(
        @PathVariable UUID serviceId,
        @PathVariable UUID taskId
    ) {
        serviceTaskService.delete(taskId);
        return ResponseEntity.noContent().build();
    }

    private PlanningDashboardSnapshotResponse.TaskItem toResponse(ServiceTask t) {
        return new PlanningDashboardSnapshotResponse.TaskItem(
            t.getId(), t.getServiceRequirementId(), t.getTitle(),
            t.getDescription(), t.getStatus(), t.getPriority(),
            t.getAssignedTo(), t.getDueDate(), t.getSortOrder(),
            t.getCreatedAt(), t.getUpdatedAt());
    }
}
