package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.identity.domain.model.User;

import java.util.Optional;
import java.util.UUID;

public interface CollaborationUserPort {
    Optional<User> findByIdAndOrganizationId(UUID id, UUID organizationId);
}
