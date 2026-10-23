package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.coordination.ProcurementRfp;
import org.i19n.eventorch.modules.event.planning.domain.coordination.RfpCandidate;
import org.i19n.eventorch.modules.event.planning.domain.coordination.RfpProposal;

import java.util.List;
import java.util.Optional;
import java.util.UUID;
import java.time.Instant;

/** Defines persistence operations owned by the package-centred RFP workflow. */
public interface ProcurementPort {

    List<ProcurementRfp> findActiveRfpsByEventId(UUID eventId);

    Optional<ProcurementRfp> findRfpByIdAndEventId(UUID rfpId, UUID eventId);

    Optional<ProcurementRfp> findRfpById(UUID rfpId);

    Optional<ProcurementRfp> findActiveRfpByEngagementId(UUID engagementId);

    ProcurementRfp saveRfp(ProcurementRfp rfp);

    List<RfpCandidate> findCandidatesByRfpId(UUID rfpId);

    Optional<RfpCandidate> findCandidateByIdAndRfpId(UUID candidateId, UUID rfpId);

    Optional<RfpCandidate> findCandidateByInvitationTokenHash(String tokenHash);

    void retainInvitationToken(UUID candidateId, String tokenHash, Instant expiresAt);

    void deleteRetainedInvitationTokens(UUID candidateId);

    Optional<RfpCandidate> findCandidateById(UUID candidateId);

    List<RfpCandidate> findCandidatesBySupplierOrganizationId(UUID supplierOrganizationId);

    List<RfpCandidate> findUnclaimedInvitationsByContact(String contactEmail, String providerName);

    RfpCandidate saveCandidate(RfpCandidate candidate);

    void deleteCandidate(RfpCandidate candidate);

    List<RfpProposal> findProposalsByRfpId(UUID rfpId);

    Optional<RfpProposal> findProposalByIdAndRfpId(UUID proposalId, UUID rfpId);

    RfpProposal saveProposal(RfpProposal proposal);
}
