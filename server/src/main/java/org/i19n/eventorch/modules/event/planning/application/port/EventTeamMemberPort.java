package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.EventTeamMember;

import java.util.Optional;
import java.util.UUID;

public interface EventTeamMemberPort {
    Optional<EventTeamMember> findTeamMemberByIdAndEventId(UUID id, UUID eventId);

    Optional<EventTeamMember> findTeamMemberByUserIdAndEventId(UUID userId, UUID eventId);
}
