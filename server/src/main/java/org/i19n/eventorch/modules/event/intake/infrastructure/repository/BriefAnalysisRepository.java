package org.i19n.eventorch.modules.event.intake.infrastructure.repository;

import org.i19n.eventorch.modules.event.intake.domain.planning.BriefAnalysis;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;
import java.util.UUID;

public interface BriefAnalysisRepository extends JpaRepository<BriefAnalysis, UUID> {

    Optional<BriefAnalysis> findFirstByDocumentIdOrderByCreatedAtDesc(UUID documentId);
}
