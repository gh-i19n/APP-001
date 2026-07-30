package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.audit.EventDeletionAudit;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.UUID;

/** Stores the small retained record created before operational event purge. */
public interface EventDeletionAuditRepository extends JpaRepository<EventDeletionAudit, UUID> {}
