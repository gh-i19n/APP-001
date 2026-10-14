package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.EventCustomRoleAssignment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface EventCustomRoleAssignmentRepository extends JpaRepository<EventCustomRoleAssignment, UUID> {
    List<EventCustomRoleAssignment> findByEventIdOrderByCreatedAtAsc(UUID eventId);
    List<EventCustomRoleAssignment> findByEventIdAndTeamMemberId(UUID eventId, UUID teamMemberId);
    List<EventCustomRoleAssignment> findByRoleId(UUID roleId);
    Optional<EventCustomRoleAssignment> findByIdAndEventId(UUID id, UUID eventId);

    @Query(value = """
        SELECT EXISTS (
            SELECT 1 FROM eventorch.event_custom_role_assignments a
            JOIN eventorch.event_custom_roles r ON r.id = a.role_id AND r.event_id = a.event_id
            JOIN eventorch.event_custom_role_grants g ON g.role_id = r.id
            JOIN eventorch.event_team_members m ON m.id = a.team_member_id AND m.event_id = a.event_id
            WHERE a.event_id = :eventId AND m.user_id = :userId AND r.active = TRUE
              AND r.scope = :scope AND g.action = :action
              AND ((:scope = 'EVENT' AND a.resource_id IS NULL)
                OR (:scope <> 'EVENT' AND a.resource_id = :resourceId))
        )
        """, nativeQuery = true)
    boolean hasGrant(
        @Param("eventId") UUID eventId,
        @Param("userId") UUID userId,
        @Param("scope") String scope,
        @Param("resourceId") UUID resourceId,
        @Param("action") String action
    );

    @Query(value = """
        SELECT DISTINCT g.action FROM eventorch.event_custom_role_assignments a
        JOIN eventorch.event_custom_roles r ON r.id = a.role_id AND r.event_id = a.event_id
        JOIN eventorch.event_custom_role_grants g ON g.role_id = r.id
        JOIN eventorch.event_team_members m ON m.id = a.team_member_id AND m.event_id = a.event_id
        WHERE a.event_id = :eventId AND m.user_id = :userId AND r.active = TRUE
          AND r.scope = 'EVENT' AND a.resource_id IS NULL
        """, nativeQuery = true)
    List<String> eventGrants(@Param("eventId") UUID eventId, @Param("userId") UUID userId);
}
