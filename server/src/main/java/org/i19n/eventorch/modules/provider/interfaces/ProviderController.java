package org.i19n.eventorch.modules.provider.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.provider.application.ProviderService;
import org.i19n.eventorch.modules.provider.application.command.CreateProviderCommand;
import org.i19n.eventorch.modules.provider.application.command.UpdateProviderCommand;
import org.i19n.eventorch.modules.provider.domain.model.Provider;
import org.i19n.eventorch.modules.provider.domain.enums.ProviderCategory;
import org.i19n.eventorch.modules.provider.interfaces.dto.CreateProviderRequest;
import org.i19n.eventorch.modules.provider.interfaces.dto.ProviderResponse;
import org.i19n.eventorch.modules.provider.interfaces.dto.UpdateProviderRequest;
import org.i19n.eventorch.shared.config.ApiResponse;
import org.i19n.eventorch.shared.dto.PaginatedResponse;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.DeleteMapping;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

import java.util.UUID;

@RestController
@RequestMapping("/api/v1/providers")
@RequiredArgsConstructor
public class ProviderController {

    private final ProviderService providerService;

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
