package org.i19n.eventorch.modules.provider.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.provider.application.command.CreateProviderCommand;
import org.i19n.eventorch.modules.provider.application.command.UpdateProviderCommand;
import org.i19n.eventorch.modules.provider.application.exception.ProviderNotFoundException;
import org.i19n.eventorch.modules.provider.domain.model.Provider;
import org.i19n.eventorch.modules.provider.domain.enums.ProviderCategory;
import org.i19n.eventorch.modules.provider.infrastructure.repository.ProviderRepository;
import org.i19n.eventorch.modules.provider.infrastructure.ProviderSpecification;
import org.i19n.eventorch.shared.infrastructure.TenantContext;
import org.i19n.eventorch.shared.dto.PaginatedResponse;
import org.i19n.eventorch.shared.dto.SortParser;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Set;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProviderService {

    private static final Set<String> ALLOWED_SORT_FIELDS =
        Set.of("name", "category", "location", "rating", "updatedAt", "createdAt");

    private final ProviderRepository providerRepository;
    private final TenantContext tenantContext;

    @Transactional
    public Provider createProvider(CreateProviderCommand command) {
        Provider provider = new Provider();
        provider.setOrganizationId(tenantContext.getOrganizationId());
        provider.setName(command.getName());
        provider.setCategory(command.getCategory() != null ? command.getCategory() : ProviderCategory.OTHER);
        provider.setEventTypes(command.getEventTypes());
        provider.setLocation(command.getLocation());
        provider.setContactEmail(command.getContactEmail());
        provider.setContactPhone(command.getContactPhone());
        provider.setDescription(command.getDescription());
        provider.setWebsite(command.getWebsite());
        provider.setRating(command.getRating());

        return providerRepository.save(provider);
    }

    @Transactional(readOnly = true)
    public PaginatedResponse<Provider> searchProviders(
        String search,
        ProviderCategory category,
        String eventType,
        int page,
        int size,
        String sort
    ) {
        Sort sortOrder = SortParser.parse(sort, ALLOWED_SORT_FIELDS, "createdAt");
        Pageable pageable = PageRequest.of(page, size, sortOrder);

        var spec = ProviderSpecification.build(
            tenantContext.getOrganizationId(),
            search,
            category,
            eventType
        );

        return PaginatedResponse.from(providerRepository.findAll(spec, pageable));
    }

    @Transactional(readOnly = true)
    public Provider findProviderById(UUID providerId) {
        return providerRepository.findByIdAndOrganizationId(providerId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new ProviderNotFoundException(providerId));
    }

    @Transactional
    public Provider updateProvider(UUID providerId, UpdateProviderCommand command) {
        Provider provider = providerRepository.findByIdAndOrganizationId(providerId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new ProviderNotFoundException(providerId));

        if (command.getName() != null) provider.setName(command.getName());
        if (command.getCategory() != null) provider.setCategory(command.getCategory());
        if (command.getEventTypes() != null) provider.setEventTypes(command.getEventTypes());
        if (command.getLocation() != null) provider.setLocation(command.getLocation());
        if (command.getContactEmail() != null) provider.setContactEmail(command.getContactEmail());
        if (command.getContactPhone() != null) provider.setContactPhone(command.getContactPhone());
        if (command.getDescription() != null) provider.setDescription(command.getDescription());
        if (command.getWebsite() != null) provider.setWebsite(command.getWebsite());
        if (command.getActive() != null) provider.setActive(command.getActive());
        if (command.getRating() != null) provider.setRating(command.getRating());

        return providerRepository.save(provider);
    }

    @Transactional
    public void deleteProvider(UUID providerId) {
        Provider provider = providerRepository.findByIdAndOrganizationId(providerId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new ProviderNotFoundException(providerId));

        provider.setActive(false);
        providerRepository.save(provider);
    }

}
