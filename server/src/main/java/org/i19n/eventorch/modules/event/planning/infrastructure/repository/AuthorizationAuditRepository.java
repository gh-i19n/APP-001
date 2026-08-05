package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.AuthorizationAudit;
import org.springframework.data.jpa.repository.JpaRepository;
import org.i19n.eventorch.modules.event.planning.application.port.AuthorizationAuditPort;
import java.util.List;

import java.util.UUID;

/** Persists authorization decisions without exposing the repository to policy code. */
public interface AuthorizationAuditRepository extends JpaRepository<AuthorizationAudit, UUID>, AuthorizationAuditPort {

    /** Returns the newest decisions for one event for governance review. */
    @Override
    List<AuthorizationAudit> findByEventIdOrderByCreatedAtDesc(UUID eventId);
}
