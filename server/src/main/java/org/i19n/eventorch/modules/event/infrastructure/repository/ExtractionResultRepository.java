package org.i19n.eventorch.modules.event.infrastructure.repository;

import org.i19n.eventorch.modules.event.domain.planning.ExtractionResult;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface ExtractionResultRepository extends JpaRepository<ExtractionResult, UUID> {

    Optional<ExtractionResult> findByBriefId(UUID briefId);

    void deleteByBriefId(UUID briefId);
}
