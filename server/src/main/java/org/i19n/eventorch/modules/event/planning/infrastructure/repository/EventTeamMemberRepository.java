package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface EventTeamMemberRepository
    extends JpaRepository<EventTeamMember, UUID>, EventTeamMemberPort {

    @Override
    default Optional<EventTeamMember> findTeamMemberByIdAndEventId(UUID id, UUID eventId) {
        return findByIdAndEventId(id, eventId);
    }

    @Override
    default Optional<EventTeamMember> findTeamMemberByUserIdAndEventId(
        UUID userId,
        UUID eventId
    ) {
        return findByUserIdAndEventId(userId, eventId);
    }

    List<EventTeamMember> findByEventIdOrderByCreatedAtAsc(UUID eventId);

    Optional<EventTeamMember> findByIdAndEventId(UUID id, UUID eventId);

    Optional<EventTeamMember> findByUserIdAndEventId(UUID userId, UUID eventId);

    void deleteByIdAndEventId(UUID id, UUID eventId);
}
