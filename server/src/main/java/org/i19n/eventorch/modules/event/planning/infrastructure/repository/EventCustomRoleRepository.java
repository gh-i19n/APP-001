package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.EventCustomRole;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface EventCustomRoleRepository extends JpaRepository<EventCustomRole, UUID> {
    List<EventCustomRole> findByEventIdAndActiveTrueOrderByNameAsc(UUID eventId);
    Optional<EventCustomRole> findByIdAndEventIdAndActiveTrue(UUID id, UUID eventId);
}
