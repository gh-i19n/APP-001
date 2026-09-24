package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.application.port.EventTeamMemberPort;
import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Collection;
import java.util.Optional;
import java.util.UUID;

public interface EventTeamMemberRepository
    extends JpaRepository<EventTeamMember, UUID>, EventTeamMemberPort {

    @Modifying
    @Query("""
        delete from EventTeamMember m where m.userId = :userId and m.eventId in (
          select e.id from Event e where e.organizationId = :organizationId)""")
    void deleteByUserIdAndOrganizationId(UUID userId, UUID organizationId);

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

    List<EventTeamMember> findByUserId(UUID userId);

    List<EventTeamMember> findByUserIdAndEventIdIn(UUID userId, Collection<UUID> eventIds);

    Optional<EventTeamMember> findByIdAndEventId(UUID id, UUID eventId);

    Optional<EventTeamMember> findByUserIdAndEventId(UUID userId, UUID eventId);

    Optional<EventTeamMember> findFirstByEventIdAndEmailIgnoreCaseAndUserIdIsNull(
        UUID eventId,
        String email
    );

    void deleteByIdAndEventId(UUID id, UUID eventId);
}
