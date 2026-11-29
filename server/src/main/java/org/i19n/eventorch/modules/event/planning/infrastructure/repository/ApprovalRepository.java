package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ApprovalSubjectType;
import org.i19n.eventorch.modules.event.planning.domain.planning.Approval;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import jakarta.persistence.LockModeType;

import java.util.List;
import java.util.UUID;

public interface ApprovalRepository extends JpaRepository<Approval, UUID> {

    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("select a from Approval a where a.id = :approvalId")
    java.util.Optional<Approval> findByIdForUpdate(@Param("approvalId") UUID approvalId);

    List<Approval> findByEventIdOrderByCreatedAtDesc(UUID eventId);

    List<Approval> findByEventIdAndSubjectTypeAndStatus(
            UUID eventId,
            ApprovalSubjectType subjectType,
            ApprovalStatus status);

    java.util.Optional<Approval> findByEventIdAndClientRequestKey(UUID eventId, UUID clientRequestKey);

    List<Approval> findByRecipientContactIdOrderByCreatedAtDesc(UUID recipientContactId);

    boolean existsByEventIdAndSubjectTypeAndStatus(UUID eventId, ApprovalSubjectType subjectType, ApprovalStatus status);

    /**
     * Every approval where this contact is any recipient — primary or added —
     * for the client portal, which must show a co-recipient's approvals too,
     * not just the ones where they happen to be the original addressee.
     */
    @Query("""
        select distinct a from Approval a
        join ApprovalRecipient r on r.approvalId = a.id
        where r.contactId = :contactId
        order by a.createdAt desc""")
    List<Approval> findAllWhereContactIsRecipient(@Param("contactId") UUID contactId);
}
