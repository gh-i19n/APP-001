package org.i19n.eventorch.modules.providermgmt.infrastructure.repository;

import org.i19n.eventorch.modules.providermgmt.domain.model.ProviderOffering;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.UUID;

public interface ProviderOfferingRepository extends JpaRepository<ProviderOffering, UUID> {

    List<ProviderOffering> findByProviderIdOrderByCreatedAtAsc(UUID providerId);

    List<ProviderOffering> findByProviderIdAndIsActiveTrueOrderByCreatedAtAsc(UUID providerId);

    List<ProviderOffering> findByCategoryAndIsActiveTrueOrderByCreatedAtAsc(String category);
}
