package org.i19n.eventorch.modules.event.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.ServiceService;
import org.i19n.eventorch.modules.event.application.command.CreateServiceCommand;
import org.i19n.eventorch.modules.event.application.command.DeliverableCommand;
import org.i19n.eventorch.modules.event.application.command.UpdateServiceCommand;
import org.i19n.eventorch.modules.event.domain.model.ServiceDeliverable;
import org.i19n.eventorch.modules.event.interfaces.dto.ChangeServiceStatusRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.CreateServiceRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.DeliverableRequest;
import org.i19n.eventorch.modules.event.interfaces.dto.ServiceDeliverableResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.ServiceResponse;
import org.i19n.eventorch.modules.event.interfaces.dto.UpdateServiceRequest;
import org.i19n.eventorch.shared.config.ApiResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/events/{eventId}/services")
@RequiredArgsConstructor
public class ServiceController {

    private final ServiceService serviceService;

    @PostMapping
    public ResponseEntity<ApiResponse<ServiceResponse>> create(
        @PathVariable UUID eventId,
        @Valid @RequestBody CreateServiceRequest request
                                                              ) {
        var service = serviceService.createService(eventId, toCreateCommand(request));
        var deliverables = toDeliverableResponses(serviceService.getDeliverables(service.getId()));
        return ResponseEntity.status(HttpStatus.CREATED)
                             .body(ApiResponse.success(ServiceResponse.from(service, deliverables)));
    }

    @GetMapping
    public ResponseEntity<ApiResponse<List<ServiceResponse>>> listByEvent(@PathVariable UUID eventId) {
        var services = serviceService.getServicesByEvent(eventId);
        var responses = services.stream()
                                .map(s -> {
                                    var deliverables =
                                        toDeliverableResponses(serviceService.getDeliverables(s.getId()));
                                    return ServiceResponse.from(s, deliverables);
                                })
                                .toList();
        return ResponseEntity.ok(ApiResponse.success(responses));
    }

    @GetMapping("/{serviceId}")
    public ResponseEntity<ApiResponse<ServiceResponse>> getById(
        @PathVariable UUID eventId,
        @PathVariable UUID serviceId
                                                               ) {
        var service = serviceService.getService(serviceId);
        var deliverables = toDeliverableResponses(serviceService.getDeliverables(service.getId()));
        return ResponseEntity.ok(ApiResponse.success(ServiceResponse.from(service, deliverables)));
    }

    @PutMapping("/{serviceId}")
    public ResponseEntity<ApiResponse<ServiceResponse>> update(
        @PathVariable UUID eventId,
        @PathVariable UUID serviceId,
        @Valid @RequestBody UpdateServiceRequest request
                                                              ) {
        var service = serviceService.updateService(serviceId, toUpdateCommand(request));
        var deliverables = toDeliverableResponses(serviceService.getDeliverables(service.getId()));
        return ResponseEntity.ok(ApiResponse.success(ServiceResponse.from(service, deliverables)));
    }

    @DeleteMapping("/{serviceId}")
    public ResponseEntity<ApiResponse<Void>> delete(
        @PathVariable UUID eventId,
        @PathVariable UUID serviceId
                                                   ) {
        serviceService.deleteService(serviceId);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{serviceId}/status")
    public ResponseEntity<ApiResponse<ServiceResponse>> changeStatus(
        @PathVariable UUID eventId,
        @PathVariable UUID serviceId,
        @Valid @RequestBody ChangeServiceStatusRequest request
                                                                    ) {
        var service = serviceService.changeServiceStatus(serviceId, request.status());
        var deliverables = toDeliverableResponses(serviceService.getDeliverables(service.getId()));
        return ResponseEntity.ok(ApiResponse.success(ServiceResponse.from(service, deliverables)));
    }

    private List<ServiceDeliverableResponse> toDeliverableResponses(List<ServiceDeliverable> deliverables) {
        return deliverables == null ? List.of() : deliverables.stream()
                                                              .map(d -> new ServiceDeliverableResponse(
                                                                  d.getId(),
                                                                  d.getServiceId(),
                                                                  d.getDescription(),
                                                                  d.getStatus(),
                                                                  d.getDueDate(),
                                                                  d.getCreatedAt(),
                                                                  d.getUpdatedAt()
                                                              ))
                                                              .toList();
    }

    private CreateServiceCommand toCreateCommand(CreateServiceRequest request) {
        return new CreateServiceCommand(
            request.name(),
            request.timing(),
            request.providerId(),
            request.providerName(),
            request.budgetPlanned(),
            request.scheduleStart(),
            request.scheduleEnd(),
            request.notes(),
            request.deliverables() == null
                ? List.of()
                : request.deliverables().stream().map(this::toDeliverableCommand).toList()
        );
    }

    private UpdateServiceCommand toUpdateCommand(UpdateServiceRequest request) {
        return new UpdateServiceCommand(
            request.name(),
            request.timing(),
            request.providerId(),
            request.providerName(),
            request.budgetPlanned(),
            request.scheduleStart(),
            request.scheduleEnd(),
            request.notes(),
            request.deliverables() == null
                ? null
                : request.deliverables().stream().map(this::toDeliverableCommand).toList()
        );
    }

    private DeliverableCommand toDeliverableCommand(DeliverableRequest request) {
        return new DeliverableCommand(request.description(), request.status(), request.dueDate());
    }
}
