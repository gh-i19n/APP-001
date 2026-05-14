package org.i19n.eventorch.modules.provider.interfaces;

import jakarta.validation.Valid;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.provider.application.ProviderService;
import org.i19n.eventorch.modules.provider.domain.ProviderCategory;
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
        PaginatedResponse<ProviderResponse> result =
            providerService.searchProviders(search, category, eventType, page, size, sort);
        return ResponseEntity.ok(ApiResponse.success(result));
    }

    @PostMapping
    public ResponseEntity<ApiResponse<ProviderResponse>> create(
        @Valid @RequestBody CreateProviderRequest request
    ) {
        ProviderResponse response = providerService.createProvider(request);
        return ResponseEntity.status(HttpStatus.CREATED).body(ApiResponse.success(response));
    }

    @GetMapping("/{providerId}")
    public ResponseEntity<ApiResponse<ProviderResponse>> getById(@PathVariable UUID providerId) {
        ProviderResponse response = providerService.findProviderById(providerId);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @PutMapping("/{providerId}")
    public ResponseEntity<ApiResponse<ProviderResponse>> update(
        @PathVariable UUID providerId,
        @Valid @RequestBody UpdateProviderRequest request
    ) {
        ProviderResponse response = providerService.updateProvider(providerId, request);
        return ResponseEntity.ok(ApiResponse.success(response));
    }

    @DeleteMapping("/{providerId}")
    public ResponseEntity<ApiResponse<Void>> delete(@PathVariable UUID providerId) {
        providerService.deleteProvider(providerId);
        return ResponseEntity.noContent().build();
    }
}
