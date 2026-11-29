package org.i19n.eventorch.modules.providermgmt.infrastructure.repository;

import org.i19n.eventorch.modules.providermgmt.domain.model.SupplierProfile;
import org.i19n.eventorch.modules.providermgmt.domain.enums.ProviderCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface SupplierProfileRepository extends JpaRepository<SupplierProfile, UUID> {
    Optional<SupplierProfile> findByOrganizationId(UUID organizationId);

    List<SupplierProfile> findTop100ByCategoryAndBusinessNameContainingIgnoreCaseOrderByBusinessNameAsc(
        ProviderCategory category, String search);

    List<SupplierProfile> findTop100ByCategoryOrderByBusinessNameAsc(ProviderCategory category);

    List<SupplierProfile> findTop100ByBusinessNameContainingIgnoreCaseOrderByBusinessNameAsc(String search);

    List<SupplierProfile> findTop100ByOrderByBusinessNameAsc();
}
