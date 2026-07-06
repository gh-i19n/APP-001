package org.i19n.eventorch.modules.providermgmt.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.providermgmt.application.ProviderAssignmentService;
import org.i19n.eventorch.modules.providermgmt.application.ProviderOfferingService;
import org.i19n.eventorch.modules.providermgmt.application.ProviderService;
import org.i19n.eventorch.modules.providermgmt.application.command.CreateProviderCommand;
import org.i19n.eventorch.modules.providermgmt.application.command.UpdateProviderCommand;
import org.i19n.eventorch.modules.providermgmt.domain.model.Provider;
import org.i19n.eventorch.modules.providermgmt.domain.model.ProviderAssignment;
import org.i19n.eventorch.modules.providermgmt.domain.model.ProviderOffering;
import org.i19n.eventorch.modules.providermgmt.domain.enums.ProviderCategory;
import org.i19n.eventorch.modules.providermgmt.interfaces.dto.*;
import org.i19n.eventorch.shared.ApiResponse;
import org.i19n.eventorch.shared.dto.PaginatedResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDate;
import java.util.List;
import java.util.UUID;

@RestController
@RequestMapping("/api/v1/providers")
@RequiredArgsConstructor
public class ProviderController {

    private final ProviderService providerService;
    private final ProviderOfferingService offeringService;
    private final ProviderAssignmentService assignmentService;

    // ---- Provider CRUD ----

    @GetMapping
    public ResponseEntity<ApiResponse<PaginatedResponse<ProviderResponse>>> search(
        @RequestParam(required = false) String search,
        @RequestParam(required = false) ProviderCategory category,
        @RequestParam(required = false) String eventType,
        @RequestParam(defaultValue = "0") int page,
        @RequestParam(defaultValue = "20") int size,
        @RequestParam(defaultValue = "name,asc") String sort
    ) {
        PaginatedResponse<Provider> result =
            providerService.searchProviders(search, category, eventType, page, size, sort);
        return ResponseEntity.ok(ApiResponse.success(toProviderResponse(result)));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<ProviderResponse>> create(
        @Valid @RequestBody CreateProviderRequest request
    ) {
        Provider provider = providerService.createProvider(new CreateProviderCommand(
            request.name(),
            request.category(),
            request.eventTypes(),
            request.location(),
            request.contactEmail(),
            request.contactPhone(),
            request.description(),
            request.website(),
            request.rating()
        ));
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(ProviderResponse.from(provider)));
    }

    @GetMapping("/{providerId}")
    public ResponseEntity<ApiResponse<ProviderResponse>> getById(@PathVariable UUID providerId) {
        Provider provider = providerService.findProviderById(providerId);
        return ResponseEntity.ok(ApiResponse.success(ProviderResponse.from(provider)));
    }

    @PutMapping("/{providerId}")
    public ResponseEntity<ApiResponse<ProviderResponse>> update(
        @PathVariable UUID providerId,
        @Valid @RequestBody UpdateProviderRequest request
    ) {
        Provider provider = providerService.updateProvider(providerId, new UpdateProviderCommand(
            request.name(),
            request.category(),
            request.eventTypes(),
            request.location(),
            request.contactEmail(),
            request.contactPhone(),
            request.description(),
            request.website(),
            request.isActive(),
            request.rating()
        ));
        return ResponseEntity.ok(ApiResponse.success(ProviderResponse.from(provider)));
    }

    @DeleteMapping("/{providerId}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID providerId) {
        providerService.deleteProvider(providerId);
        return ResponseEntity.noContent().build();
    }

    // ---- Provider Offerings ----

    @PostMapping("/{providerId}/offerings")
    public ResponseEntity<ApiResponse<ProviderOfferingResponse>> createOffering(
        @PathVariable UUID providerId,
        @Valid @RequestBody CreateOfferingRequest request
    ) {
        ProviderOffering offering = offeringService.createOffering(
            providerId, request.name(), request.category(),
            request.description(), request.eventTypes(), request.locations(),
            request.pricingModel(), request.capacity(), request.leadTimeDays()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(ProviderOfferingResponse.from(offering)));
    }

    @GetMapping("/{providerId}/offerings")
    public ResponseEntity<ApiResponse<List<ProviderOfferingResponse>>> listOfferings(
        @PathVariable UUID providerId
    ) {
        List<ProviderOfferingResponse> offerings = offeringService.listByProvider(providerId)
            .stream().map(ProviderOfferingResponse::from).toList();
        return ResponseEntity.ok(ApiResponse.success(offerings));
    }

    @GetMapping("/offerings/{offeringId}")
    public ResponseEntity<ApiResponse<ProviderOfferingResponse>> getOffering(
        @PathVariable UUID offeringId
    ) {
        ProviderOffering offering = offeringService.getOffering(offeringId);
        return ResponseEntity.ok(ApiResponse.success(ProviderOfferingResponse.from(offering)));
    }

    @PutMapping("/offerings/{offeringId}")
    public ResponseEntity<ApiResponse<ProviderOfferingResponse>> updateOffering(
        @PathVariable UUID offeringId,
        @Valid @RequestBody UpdateOfferingRequest request
    ) {
        ProviderOffering offering = offeringService.updateOffering(
            offeringId, request.name(), request.category(),
            request.description(), request.eventTypes(), request.locations(),
            request.pricingModel(), request.capacity(), request.leadTimeDays()
        );
        return ResponseEntity.ok(ApiResponse.success(ProviderOfferingResponse.from(offering)));
    }

    @DeleteMapping("/offerings/{offeringId}")
    public ResponseEntity<ApiResponse<Void>> deactivateOffering(@PathVariable UUID offeringId) {
        offeringService.deactivateOffering(offeringId);
        return ResponseEntity.noContent().build();
    }

    // ---- Provider Assignments ----

    @PostMapping("/assignments")
    public ResponseEntity<ApiResponse<ProviderAssignmentResponse>> createAssignment(
        @RequestParam UUID serviceRequirementId,
        @Valid @RequestBody CreateAssignmentRequest request
    ) {
        LocalDate startDate = request.startDate() != null ? LocalDate.parse(request.startDate()) : null;
        LocalDate endDate = request.endDate() != null ? LocalDate.parse(request.endDate()) : null;
        ProviderAssignment assignment = assignmentService.assign(
            serviceRequirementId, request.providerId(), request.offeringId(),
            request.agreedScope(), request.agreedCost(),
            startDate, endDate, request.invitationId()
        );
        return ResponseEntity.status(HttpStatus.CREATED)
            .body(ApiResponse.success(ProviderAssignmentResponse.from(assignment)));
    }

    @GetMapping("/assignments/by-service/{serviceRequirementId}")
    public ResponseEntity<ApiResponse<List<ProviderAssignmentResponse>>> listAssignmentsByService(
        @PathVariable UUID serviceRequirementId
    ) {
        List<ProviderAssignmentResponse> assignments = assignmentService
            .listByServiceRequirement(serviceRequirementId)
            .stream().map(ProviderAssignmentResponse::from).toList();
        return ResponseEntity.ok(ApiResponse.success(assignments));
    }

    @GetMapping("/assignments/by-provider/{providerId}")
    public ResponseEntity<ApiResponse<List<ProviderAssignmentResponse>>> listAssignmentsByProvider(
        @PathVariable UUID providerId
    ) {
        List<ProviderAssignmentResponse> assignments = assignmentService
            .listByProvider(providerId)
            .stream().map(ProviderAssignmentResponse::from).toList();
        return ResponseEntity.ok(ApiResponse.success(assignments));
    }

    private PaginatedResponse<ProviderResponse> toProviderResponse(PaginatedResponse<Provider> result) {
        return new PaginatedResponse<>(
            result.content().stream().map(ProviderResponse::from).toList(),
            result.page(),
            result.size(),
            result.totalElements(),
            result.totalPages(),
            result.first(),
            result.last()
        );
    }
}
