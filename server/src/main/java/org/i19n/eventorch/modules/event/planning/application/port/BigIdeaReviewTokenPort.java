package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.BigIdeaReviewToken;

import java.util.List;
import java.util.UUID;
import java.util.Optional;

public interface BigIdeaReviewTokenPort {
    Optional<BigIdeaReviewToken> findTopByPlanIdAndReviewTypeOrderByCreatedAtDesc(
        UUID planId, String reviewType
    );
    List<BigIdeaReviewToken> findByPlanIdAndReviewTypeAndClientEmailIgnoreCaseOrderByCreatedAtDesc(
        UUID planId,
        String reviewType,
        String clientEmail
    );
}
