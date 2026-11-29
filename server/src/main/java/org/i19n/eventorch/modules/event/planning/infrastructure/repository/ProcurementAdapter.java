package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import jakarta.persistence.EntityManager;
import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.planning.application.port.ProcurementPort;
import org.i19n.eventorch.modules.event.planning.domain.coordination.ProcurementRfp;
import org.i19n.eventorch.modules.event.planning.domain.coordination.RfpCandidate;
import org.i19n.eventorch.modules.event.planning.domain.coordination.RfpProposal;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.time.Instant;

/** Adapts the new RFP persistence boundary to JPA without importing repositories into use cases. */
@Component
@RequiredArgsConstructor
public class ProcurementAdapter implements ProcurementPort {

    private final EntityManager entityManager;

    /** Loads every active RFP for one event in creation order. */
    @Override
    public List<ProcurementRfp> findActiveRfpsByEventId(UUID eventId) {
        return entityManager.createQuery("""
                select r from ProcurementRfp r
                where r.eventId = :eventId and r.active = true
                order by r.createdAt asc
                """, ProcurementRfp.class)
            .setParameter("eventId", eventId)
            .getResultList();
    }

    /** Resolves an RFP only inside its event boundary. */
    @Override
    public Optional<ProcurementRfp> findRfpByIdAndEventId(UUID rfpId, UUID eventId) {
        return entityManager.createQuery("""
                select r from ProcurementRfp r
                where r.id = :rfpId and r.eventId = :eventId
                """, ProcurementRfp.class)
            .setParameter("rfpId", rfpId)
            .setParameter("eventId", eventId)
            .getResultStream()
            .findFirst();
    }

    @Override
    public Optional<ProcurementRfp> findRfpById(UUID rfpId) {
        return Optional.ofNullable(entityManager.find(ProcurementRfp.class, rfpId));
    }

    /** Finds the current procurement round for one external service need. */
    @Override
    public Optional<ProcurementRfp> findActiveRfpByEngagementId(UUID engagementId) {
        return entityManager.createQuery("""
                select r from ProcurementRfp r
                where r.serviceEngagementId = :engagementId and r.active = true
                """, ProcurementRfp.class)
            .setParameter("engagementId", engagementId)
            .getResultStream()
            .findFirst();
    }

    /** Persists an RFP draft or state change. */
    @Override
    public ProcurementRfp saveRfp(ProcurementRfp rfp) {
        return entityManager.merge(rfp);
    }

    /** Loads the vendor shortlist and invitation states for an RFP. */
    @Override
    public List<RfpCandidate> findCandidatesByRfpId(UUID rfpId) {
        return entityManager.createQuery("""
                select c from RfpCandidate c
                where c.rfpId = :rfpId
                order by c.createdAt asc
                """, RfpCandidate.class)
            .setParameter("rfpId", rfpId)
            .getResultList();
    }

    /** Resolves one candidate inside the RFP that owns it. */
    @Override
    public Optional<RfpCandidate> findCandidateByIdAndRfpId(UUID candidateId, UUID rfpId) {
        return entityManager.createQuery("""
                select c from RfpCandidate c
                where c.id = :candidateId and c.rfpId = :rfpId
                """, RfpCandidate.class)
            .setParameter("candidateId", candidateId)
            .setParameter("rfpId", rfpId)
            .getResultStream()
            .findFirst();
    }

    @Override
    public Optional<RfpCandidate> findCandidateByInvitationTokenHash(String tokenHash) {
        Optional<RfpCandidate> current = entityManager.createQuery("""
                select c from RfpCandidate c
                where c.invitationTokenHash = :tokenHash
                """, RfpCandidate.class)
            .setParameter("tokenHash", tokenHash)
            .getResultStream()
            .findFirst();
        if (current.isPresent()) return current;
        List<?> owners = entityManager.createNativeQuery("""
                select candidate_id from eventorch.rfp_invitation_links
                where token_hash = :tokenHash and expires_at > now()
                """)
            .setParameter("tokenHash", tokenHash)
            .getResultList();
        Object tokenOwner = owners.isEmpty() ? null : owners.get(0);
        return tokenOwner instanceof UUID id
            ? Optional.ofNullable(entityManager.find(RfpCandidate.class, id))
            : Optional.empty();
    }

    @Override
    public void retainInvitationToken(UUID candidateId, String tokenHash, Instant expiresAt) {
        entityManager.createNativeQuery("""
                insert into eventorch.rfp_invitation_links (token_hash, candidate_id, expires_at)
                values (:tokenHash, :candidateId, :expiresAt)
                on conflict (token_hash) do nothing
                """)
            .setParameter("tokenHash", tokenHash)
            .setParameter("candidateId", candidateId)
            .setParameter("expiresAt", expiresAt)
            .executeUpdate();
    }

    @Override
    public void deleteRetainedInvitationTokens(UUID candidateId) {
        entityManager.createNativeQuery("""
                delete from eventorch.rfp_invitation_links where candidate_id = :candidateId
                """)
            .setParameter("candidateId", candidateId)
            .executeUpdate();
    }

    @Override
    public Optional<RfpCandidate> findCandidateById(UUID candidateId) {
        return Optional.ofNullable(entityManager.find(RfpCandidate.class, candidateId));
    }

    @Override
    public List<RfpCandidate> findCandidatesBySupplierOrganizationId(UUID supplierOrganizationId) {
        return entityManager.createQuery("""
                select c from RfpCandidate c
                where c.supplierOrganizationId = :supplierOrganizationId
                  and c.invitedAt is not null
                order by c.invitedAt desc
                """, RfpCandidate.class)
            .setParameter("supplierOrganizationId", supplierOrganizationId)
            .getResultList();
    }

    @Override
    public List<RfpCandidate> findUnclaimedInvitationsByContact(String contactEmail, String providerName) {
        return entityManager.createQuery("""
                select c from RfpCandidate c
                where c.supplierOrganizationId is null
                  and c.invitedAt is not null
                  and lower(trim(c.contactEmail)) = lower(trim(:contactEmail))
                  and lower(trim(c.providerName)) = lower(trim(:providerName))
                """, RfpCandidate.class)
            .setParameter("contactEmail", contactEmail)
            .setParameter("providerName", providerName)
            .getResultList();
    }

    /** Persists a shortlisted or invited vendor. */
    @Override
    public RfpCandidate saveCandidate(RfpCandidate candidate) {
        return entityManager.merge(candidate);
    }

    /** Deletes a shortlist candidate after the use case has checked its state. */
    @Override
    public void deleteCandidate(RfpCandidate candidate) {
        entityManager.remove(candidate);
    }

    /** Loads all vendor proposals for an RFP. */
    @Override
    public List<RfpProposal> findProposalsByRfpId(UUID rfpId) {
        return entityManager.createQuery("""
                select p from RfpProposal p
                where p.rfpId = :rfpId
                order by p.createdAt asc
                """, RfpProposal.class)
            .setParameter("rfpId", rfpId)
            .getResultList();
    }

    /** Resolves one proposal inside the RFP that owns it. */
    @Override
    public Optional<RfpProposal> findProposalByIdAndRfpId(UUID proposalId, UUID rfpId) {
        return entityManager.createQuery("""
                select p from RfpProposal p
                where p.id = :proposalId and p.rfpId = :rfpId
                """, RfpProposal.class)
            .setParameter("proposalId", proposalId)
            .setParameter("rfpId", rfpId)
            .getResultStream()
            .findFirst();
    }

    /** Persists a received proposal or planner decision. */
    @Override
    public RfpProposal saveProposal(RfpProposal proposal) {
        return entityManager.merge(proposal);
    }
}
