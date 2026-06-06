package org.i19n.eventorch.modules.organization.infrastructure;

import org.i19n.eventorch.modules.organization.domain.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID> {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    List<User> findByOrganizationIdOrderByLastNameAscFirstNameAsc(UUID organizationId);
}
