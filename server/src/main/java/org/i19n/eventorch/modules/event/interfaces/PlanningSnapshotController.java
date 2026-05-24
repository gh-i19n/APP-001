package org.i19n.eventorch.modules.event.interfaces;

import io.swagger.v3.oas.annotations.Operation;
import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.DependencyService;
import org.i19n.eventorch.modules.event.application.ServiceService;
import org.i19n.eventorch.modules.event.application.command.CreateDependencyCommand;
import org.i19n.eventorch.modules.event.application.snapshot.PlanningSnapshotService;
import org.i19n.eventorch.modules.event.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.interfaces.dto.ChangeServiceStatusRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.CreateDependencyRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.LockPlanRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.PlanningSnapshotResponse;
import org.i19n.eventorch.shared.dto.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}/planning")
@RequiredArgsConstructor
public class PlanningSnapshotController {

    private final PlanningSnapshotService planningSnapshotService;
    private final DependencyService dependencyService;
    private final ServiceService serviceService;

    @Operation(
        summary = "Get the canonical planning snapshot",
        description = "Returns services, dependencies, readiness, warnings, and graph projection "
            + "from the same backend planning state."
    )
    @GetMapping("/snapshot")
    public ResponseEntity<ApiResponse<PlanningSnapshotResponse>> getSnapshot(@PathVariable UUID eventId) {
        var snapshot = planningSnapshotService.getSnapshot(eventId);
        return ResponseEntity.ok(ApiResponse.success(PlanningSnapshotResponse.from(snapshot)));
    }

    @Operation(
        summary = "Add a dependency and return the updated planning snapshot",
        description = "Validates the dependency against the canonical planning state, saves it, "
            + "and returns a fresh snapshot for plan and graph projections."
    )
    @PostMapping("/dependencies")
    public ResponseEntity<ApiResponse<PlanningSnapshotResponse>> addDependency(
        @PathVariable UUID eventId,
        @Valid @RequestBody CreateDependencyRequest request
    ) {
        dependencyService.createDependency(eventId, new CreateDependencyCommand(
            request.upstreamServiceId(),
            request.downstreamServiceId(),
            request.dependencyType() != null ? request.dependencyType() : DependencyType.FS,
            request.isBlocking(),
            request.lagDays(),
            request.critical(),
            request.reason()
        ));
        var snapshot = planningSnapshotService.getSnapshot(eventId);
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(PlanningSnapshotResponse.from(snapshot)));
    }

    @Operation(
        summary = "Remove a dependency and return the updated planning snapshot",
        description = "Deletes a dependency edge from the canonical planning state and returns "
            + "a fresh snapshot for synchronized plan and graph views."
    )
    @DeleteMapping("/dependencies/{dependencyId}")
    public ResponseEntity<ApiResponse<PlanningSnapshotResponse>> removeDependency(
        @PathVariable UUID eventId,
        @PathVariable UUID dependencyId
    ) {
        dependencyService.deleteDependency(dependencyId);
        var snapshot = planningSnapshotService.getSnapshot(eventId);
        return ResponseEntity.ok(ApiResponse.success(PlanningSnapshotResponse.from(snapshot)));
    }

    @Operation(
        summary = "Change a service status and return the updated planning snapshot",
        description = "Updates service status through the planning domain model and returns a "
            + "fresh snapshot so service readiness and graph blocked state stay synchronized."
    )
    @PatchMapping("/services/{serviceId}/status")
    public ResponseEntity<ApiResponse<PlanningSnapshotResponse>> changeServiceStatus(
        @PathVariable UUID eventId,
        @PathVariable UUID serviceId,
        @Valid @RequestBody ChangeServiceStatusRequest request
    ) {
        serviceService.changeServiceStatus(serviceId, request.status());
        var snapshot = planningSnapshotService.getSnapshot(eventId);
        return ResponseEntity.ok(ApiResponse.success(PlanningSnapshotResponse.from(snapshot)));
    }

    @Operation(
        summary = "Lock a ready planning snapshot",
        description = "Moves the event from planning into coordination when the plan satisfies the "
            + "five plan-readiness rules and the planner sends an explicit approval gesture."
    )
    @PostMapping("/lock")
    public ResponseEntity<ApiResponse<PlanningSnapshotResponse>> lockPlan(
        @PathVariable UUID eventId,
        @Valid @RequestBody LockPlanRequest request
    ) {
        var snapshot = planningSnapshotService.lockPlan(eventId, request);
        return ResponseEntity.ok(ApiResponse.success(PlanningSnapshotResponse.from(snapshot)));
    }
}
