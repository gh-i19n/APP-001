package org.i19n.eventorch.modules.identity.infrastructure;

import org.i19n.eventorch.modules.event.planning.application.port.CollaborationUserPort;
import org.i19n.eventorch.modules.identity.domain.model.User;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface UserRepository extends JpaRepository<User, UUID>, CollaborationUserPort {

    /** Global identity lookup — email is the identity key across all organizations. */
    Optional<User> findByEmail(String email);

    /**
     * Same lookup as {@link #findByEmail}, but takes a row lock (SELECT … FOR
     * UPDATE) held until the transaction ends. Used by the password-reset
     * request so concurrent requests for one account are serialised.
     */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT u FROM User u WHERE u.email = :email")
    Optional<User> findByEmailForUpdate(@Param("email") String email);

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
