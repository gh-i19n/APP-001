package org.i19n.eventorch.modules.identity.infrastructure;

import jakarta.persistence.LockModeType;
import org.i19n.eventorch.modules.event.planning.application.port.CollaborationUserPort;
import org.i19n.eventorch.modules.identity.domain.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID>, CollaborationUserPort {

    /** Global identity lookup — email is the identity key across all organizations. */
    Optional<User> findByEmail(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select user from User user where user.email = :email")
    Optional<User> findByEmailForUpdate(String email);

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select user from User user where user.id = :id")
    Optional<User> findByIdForUpdate(UUID id);

    boolean existsByEmail(String email);

    /**
     * "User in organization" is now defined by an ACTIVE membership. The method
     * name is kept so the {@code CollaborationUserPort} contract and its ~14
     * call sites stay untouched.
     */
    @Query("""
        select u from User u where u.id = :id and exists (
          select 1 from OrganizationMembership m
          where m.userId = u.id and m.organizationId = :organizationId and m.status = org.i19n.eventorch.modules.identity.domain.model.MembershipStatus.ACTIVE)""")
    Optional<User> findByIdAndOrganizationId(UUID id, UUID organizationId);

    @Query("""
        select u from User u where exists (
          select 1 from OrganizationMembership m
          where m.userId = u.id and m.organizationId = :organizationId and m.status = org.i19n.eventorch.modules.identity.domain.model.MembershipStatus.ACTIVE)
        order by u.lastName asc, u.firstName asc""")
    List<User> findByOrganizationIdOrderByLastNameAscFirstNameAsc(UUID organizationId);
}
