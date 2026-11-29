package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.OpenItemConversion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OpenItemConversionRepository
    extends JpaRepository<OpenItemConversion, UUID> {

    Optional<OpenItemConversion> findByPlanIdAndSourceTypeAndSourceId(
        UUID planId,
        OpenItemConversion.SourceType sourceType,
        UUID sourceId
    );

    List<OpenItemConversion> findAllByPlanIdOrderByCreatedAtDesc(UUID planId);
}
