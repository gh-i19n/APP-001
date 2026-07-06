package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.BigIdeaReviewToken;

import java.util.List;
import java.util.UUID;

public interface BigIdeaReviewTokenPort {
    List<BigIdeaReviewToken> findByPlanIdAndReviewTypeAndClientEmailIgnoreCaseOrderByCreatedAtDesc(
        UUID planId,
        String reviewType,
        String clientEmail
    );
}
