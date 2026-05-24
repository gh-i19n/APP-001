package org.i19n.eventorch.modules.event.infrastructure.repository;

import org.i19n.eventorch.modules.event.domain.model.BlueprintReviewItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface BlueprintReviewItemRepository extends JpaRepository<BlueprintReviewItem, UUID> {

    List<BlueprintReviewItem> findByEventIdOrderByDisplayOrderAsc(UUID eventId);

    Optional<BlueprintReviewItem> findByEventIdAndId(UUID eventId, UUID id);

    void deleteByEventId(UUID eventId);
}
