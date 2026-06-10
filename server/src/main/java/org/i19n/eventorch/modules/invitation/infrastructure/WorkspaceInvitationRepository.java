package org.i19n.eventorch.modules.invitation.infrastructure;

import org.i19n.eventorch.modules.invitation.domain.WorkspaceInvitation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface WorkspaceInvitationRepository extends JpaRepository<WorkspaceInvitation, UUID> {

    Optional<WorkspaceInvitation> findByToken(String token);

    List<WorkspaceInvitation> findByEventIdOrderByCreatedAtDesc(UUID eventId);

    List<WorkspaceInvitation> findByEventIdAndStatusOrderByCreatedAtDesc(UUID eventId, String status);
}
