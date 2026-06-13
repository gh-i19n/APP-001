package org.i19n.eventorch.modules.providermgmt.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.providermgmt.application.exception.ProviderNotFoundException;
import org.i19n.eventorch.modules.providermgmt.domain.model.Provider;
import org.i19n.eventorch.modules.providermgmt.domain.model.ProviderOffering;
import org.i19n.eventorch.modules.providermgmt.infrastructure.repository.ProviderOfferingRepository;
import org.i19n.eventorch.modules.providermgmt.infrastructure.repository.ProviderRepository;
import org.i19n.eventorch.shared.TenantContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class ProviderOfferingService {

    private final ProviderOfferingRepository offeringRepository;
    private final ProviderRepository providerRepository;
    private final TenantContext tenantContext;

    @Transactional
    public ProviderOffering createOffering(UUID providerId, String name, String category,
                                           String description, String eventTypes, String locations,
                                           String pricingModel, Integer capacity, Integer leadTimeDays) {
        providerRepository.findByIdAndOrganizationId(providerId, tenantContext.getOrganizationId())
            .orElseThrow(() -> new ProviderNotFoundException(providerId));

        ProviderOffering offering = new ProviderOffering();
        offering.setProviderId(providerId);
        offering.setName(name);
        offering.setCategory(category);
        offering.setDescription(description);
        offering.setEventTypes(eventTypes);
        offering.setLocations(locations);
        offering.setPricingModel(pricingModel != null ? pricingModel : "QUOTED");
        offering.setCapacity(capacity);
        offering.setLeadTimeDays(leadTimeDays);
        return offeringRepository.save(offering);
    }

    @Transactional(readOnly = true)
    public List<ProviderOffering> listByProvider(UUID providerId) {
        return offeringRepository.findByProviderIdAndIsActiveTrueOrderByCreatedAtAsc(providerId);
    }

    @Transactional(readOnly = true)
    public List<ProviderOffering> listByCategory(String category) {
        return offeringRepository.findByCategoryAndIsActiveTrueOrderByCreatedAtAsc(category);
    }

    @Transactional(readOnly = true)
    public ProviderOffering getOffering(UUID offeringId) {
        return offeringRepository.findById(offeringId)
            .orElseThrow(() -> new IllegalArgumentException("Offering not found: " + offeringId));
    }

    @Transactional
    public ProviderOffering updateOffering(UUID offeringId, String name, String category,
                                           String description, String eventTypes, String locations,
                                           String pricingModel, Integer capacity, Integer leadTimeDays) {
        ProviderOffering offering = getOffering(offeringId);
        if (name != null && !name.isBlank()) offering.setName(name.trim());
        if (category != null && !category.isBlank()) offering.setCategory(category);
        if (description != null) offering.setDescription(description);
        if (eventTypes != null) offering.setEventTypes(eventTypes);
        if (locations != null) offering.setLocations(locations);
        if (pricingModel != null) offering.setPricingModel(pricingModel);
        if (capacity != null) offering.setCapacity(capacity);
        if (leadTimeDays != null) offering.setLeadTimeDays(leadTimeDays);
        return offeringRepository.save(offering);
    }

    @Transactional
    public void deactivateOffering(UUID offeringId) {
        ProviderOffering offering = getOffering(offeringId);
        offering.setActive(false);
        offeringRepository.save(offering);
    }
}
