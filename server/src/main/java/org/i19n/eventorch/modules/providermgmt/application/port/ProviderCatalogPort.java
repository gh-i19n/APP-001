package org.i19n.eventorch.modules.providermgmt.application.port;

import org.i19n.eventorch.modules.providermgmt.domain.model.Provider;

import java.util.Optional;
import java.util.UUID;

public interface ProviderCatalogPort {
    Optional<Provider> findProviderByIdAndOrganizationId(UUID providerId, UUID organizationId);

    Optional<Provider> findByIdAndOrganizationId(UUID id, UUID organizationId);

    Optional<Provider> findByOrganizationIdAndSupplierOrganizationId(
        UUID organizationId, UUID supplierOrganizationId);
}
