package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.BigIdeaReviewToken;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.List;
import java.util.UUID;

public interface BigIdeaReviewTokenRepository extends JpaRepository<BigIdeaReviewToken, UUID> {

    Optional<BigIdeaReviewToken> findByToken(String token);

    Optional<BigIdeaReviewToken> findTopByPlanIdAndReviewTypeOrderByCreatedAtDesc(
        UUID planId,
        String reviewType
    );

    List<BigIdeaReviewToken> findByPlanIdAndBatchIdAndReviewTypeOrderByCreatedAtAsc(
        UUID planId,
        UUID batchId,
        String reviewType
    );
}
