package org.i19n.eventorch.modules.event.interfaces;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotNull;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.CreateDependencyCommand;
import org.i19n.eventorch.modules.event.application.DependencyService;
import org.i19n.eventorch.modules.event.domain.DependencyType;
import org.i19n.eventorch.shared.config.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}/dependencies")
@RequiredArgsConstructor
public class DependencyController {

    private final DependencyService dependencyService;

    public record CreateDependencyRequest(
        @NotNull UUID upstreamServiceId,
        @NotNull UUID downstreamServiceId,
        DependencyType dependencyType,
        boolean isBlocking,
        int lagDays
    ) {
    }

    public record DependencyResponse(
        UUID id,
        UUID upstreamServiceId,
        UUID downstreamServiceId,
        DependencyType dependencyType,
        boolean isBlocking,
        int lagDays
    ) {
        static DependencyResponse from(org.i19n.eventorch.modules.event.domain.ServiceDependency dep) {
            return new DependencyResponse(
                dep.getId(),
                dep.getUpstreamServiceId(),
                dep.getDownstreamServiceId(),
                dep.getDependencyType(),
                dep.isBlocking(),
                dep.getLagDays()
            );
        }
    }

    @PostMapping
    public ResponseEntity<ApiResponse<DependencyResponse>> create(
        @PathVariable UUID eventId,
        @Valid @RequestBody CreateDependencyRequest request
                                                                 ) {
        var dep = dependencyService.createDependency(eventId,
            new CreateDependencyCommand(
                request.upstreamServiceId(),
                request.downstreamServiceId(),
                request.dependencyType() != null ? request.dependencyType() : DependencyType.FS,
                request.isBlocking(),
                request.lagDays()
            ));
        return ResponseEntity.status(HttpStatus.CREATED)
                             .body(ApiResponse.success(DependencyResponse.from(dep)));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<DependencyResponse>>> listByEvent(@PathVariable UUID eventId) {
        var deps = dependencyService.getDependenciesByEvent(eventId);
        var responses = deps.stream().map(DependencyResponse::from).toList();
        return ResponseEntity.ok(ApiResponse.success(responses));
    }

    @DeleteMapping("/{dependencyId}")
    public ResponseEntity<ApiResponse<Void>> delete(
        @PathVariable UUID eventId,
        @PathVariable UUID dependencyId
                                                   ) {
        dependencyService.deleteDependency(dependencyId);
        return ResponseEntity.noContent().build();
    }
}
