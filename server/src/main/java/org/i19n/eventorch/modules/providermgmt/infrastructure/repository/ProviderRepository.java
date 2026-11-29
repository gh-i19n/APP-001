package org.i19n.eventorch.modules.providermgmt.infrastructure.repository;

import org.i19n.eventorch.modules.providermgmt.application.port.ProviderCatalogPort;
import org.i19n.eventorch.modules.providermgmt.domain.model.Provider;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;

import java.util.Optional;
import java.util.UUID;

public interface ProviderRepository
    extends JpaRepository<Provider, UUID>, JpaSpecificationExecutor<Provider>, ProviderCatalogPort {

    Optional<Provider> findByIdAndOrganizationId(UUID id, UUID organizationId);

    Optional<Provider> findByOrganizationIdAndSupplierOrganizationId(
        UUID organizationId, UUID supplierOrganizationId);
}
