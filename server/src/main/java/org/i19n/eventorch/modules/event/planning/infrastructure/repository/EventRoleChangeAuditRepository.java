package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.EventRoleChangeAudit;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

public interface EventRoleChangeAuditRepository extends JpaRepository<EventRoleChangeAudit, UUID> {}
