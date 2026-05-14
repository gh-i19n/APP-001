package org.i19n.eventorch.modules.provider.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.provider.domain.Provider;
import org.i19n.eventorch.modules.provider.domain.ProviderCategory;
import org.i19n.eventorch.modules.provider.infrastructure.ProviderRepository;
import org.i19n.eventorch.modules.provider.infrastructure.ProviderSpecification;
import org.i19n.eventorch.modules.provider.interfaces.dto.CreateProviderRequest;
import org.i19n.eventorch.modules.provider.interfaces.dto.ProviderResponse;
import org.i19n.eventorch.modules.provider.interfaces.dto.UpdateProviderRequest;
import org.i19n.eventorch.shared.config.TenantContext;
import org.i19n.eventorch.shared.dto.PaginatedResponse;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProviderService {

    private final ProviderRepository providerRepository;
    private final TenantContext tenantContext;

    @Transactional
    public ProviderResponse createProvider(CreateProviderRequest request) {
        Provider provider = new Provider();
        provider.setOrganizationId(tenantContext.getOrganizationId());
        provider.setName(request.name());
        provider.setCategory(request.category() != null ? request.category() : ProviderCategory.OTHER);
        provider.setEventTypes(request.eventTypes());
        provider.setLocation(request.location());
        provider.setContactEmail(request.contactEmail());
        provider.setContactPhone(request.contactPhone());
        provider.setDescription(request.description());
        provider.setWebsite(request.website());
        provider.setRating(request.rating());

        Provider saved = providerRepository.save(provider);
        return ProviderResponse.from(saved);
    }

    @Transactional(readOnly = true)
    public PaginatedResponse<ProviderResponse> searchProviders(
        String search,
        ProviderCategory category,
        String eventType,
        int page,
        int size,
        String sort
    ) {
        Sort sortOrder = parseSort(sort);
        Pageable pageable = PageRequest.of(page, size, sortOrder);

        var spec = ProviderSpecification.build(
            tenantContext.getOrganizationId(),
            search,
            category,
            eventType
        );

        Page<Provider> result = providerRepository.findAll(spec, pageable);
        Page<ProviderResponse> responsePage = result.map(ProviderResponse::from);
        return PaginatedResponse.from(responsePage);
    }

    @Transactional(readOnly = true)
    public ProviderResponse findProviderById(UUID providerId) {
        Provider provider = providerRepository.findByIdAndOrganizationId(providerId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new ProviderNotFoundException(providerId));
        return ProviderResponse.from(provider);
    }

    @Transactional
    public ProviderResponse updateProvider(UUID providerId, UpdateProviderRequest request) {
        Provider provider = providerRepository.findByIdAndOrganizationId(providerId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new ProviderNotFoundException(providerId));

        if (request.name() != null) provider.setName(request.name());
        if (request.category() != null) provider.setCategory(request.category());
        if (request.eventTypes() != null) provider.setEventTypes(request.eventTypes());
        if (request.location() != null) provider.setLocation(request.location());
        if (request.contactEmail() != null) provider.setContactEmail(request.contactEmail());
        if (request.contactPhone() != null) provider.setContactPhone(request.contactPhone());
        if (request.description() != null) provider.setDescription(request.description());
        if (request.website() != null) provider.setWebsite(request.website());
        if (request.isActive() != null) provider.setActive(request.isActive());
        if (request.rating() != null) provider.setRating(request.rating());

        Provider saved = providerRepository.save(provider);
        return ProviderResponse.from(saved);
    }

    @Transactional
    public void deleteProvider(UUID providerId) {
        Provider provider = providerRepository.findByIdAndOrganizationId(providerId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new ProviderNotFoundException(providerId));

        provider.setActive(false);
        providerRepository.save(provider);
    }

    private Sort parseSort(String sort) {
        if (sort == null || sort.isBlank()) {
            return Sort.by(Sort.Direction.ASC, "name");
        }
        String[] parts = sort.split(",");
        String property = parts[0].trim();
        Sort.Direction direction = parts.length > 1 && "asc".equalsIgnoreCase(parts[1].trim())
            ? Sort.Direction.ASC
            : Sort.Direction.DESC;

        return switch (property) {
            case "name" -> Sort.by(direction, "name");
            case "category" -> Sort.by(direction, "category");
            case "location" -> Sort.by(direction, "location");
            case "rating" -> Sort.by(direction, "rating");
            case "updatedAt" -> Sort.by(direction, "updatedAt");
            default -> Sort.by(direction, "createdAt");
        };
    }
}
