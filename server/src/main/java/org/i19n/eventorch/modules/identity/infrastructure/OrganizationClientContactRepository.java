package org.i19n.eventorch.modules.identity.infrastructure;

import org.i19n.eventorch.modules.identity.domain.model.OrganizationClientContact;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OrganizationClientContactRepository
    extends JpaRepository<OrganizationClientContact, UUID> {

    List<OrganizationClientContact> findByOrganizationIdOrderByNameAsc(UUID organizationId);

    Optional<OrganizationClientContact> findByIdAndOrganizationId(
        UUID id,
        UUID organizationId
    );

    boolean existsByOrganizationIdAndEmailIgnoreCase(UUID organizationId, String email);
}
