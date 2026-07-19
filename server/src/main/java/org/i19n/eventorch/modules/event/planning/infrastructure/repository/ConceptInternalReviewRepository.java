package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.enums.ConceptReviewStatus;
import org.i19n.eventorch.modules.event.planning.domain.planning.ConceptInternalReview;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface ConceptInternalReviewRepository extends JpaRepository<ConceptInternalReview, UUID> {

    Optional<ConceptInternalReview> findFirstByEventIdOrderByCreatedAtDesc(UUID eventId);

    List<ConceptInternalReview> findByEventIdAndStatus(UUID eventId, ConceptReviewStatus status);
}
