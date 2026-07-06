package org.i19n.eventorch.modules.identity.infrastructure;

import org.i19n.eventorch.modules.identity.domain.model.Organization;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface OrganizationRepository extends JpaRepository<Organization, UUID> {

    boolean existsBySlug(String slug);
}
