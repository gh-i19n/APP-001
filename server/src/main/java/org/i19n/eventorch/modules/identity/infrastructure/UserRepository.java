package org.i19n.eventorch.modules.identity.infrastructure;

import org.i19n.eventorch.modules.event.planning.application.port.CollaborationUserPort;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID>, CollaborationUserPort {

    Optional<User> findByEmail(String email);

    boolean existsByEmail(String email);

    Optional<User> findByIdAndOrganizationId(UUID id, UUID organizationId);

    List<User> findByOrganizationIdOrderByLastNameAscFirstNameAsc(UUID organizationId);
}
