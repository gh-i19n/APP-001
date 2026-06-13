package org.i19n.eventorch.modules.event.planning.infrastructure.repository;

import org.i19n.eventorch.modules.event.planning.domain.planning.OpenItemServiceConversion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface OpenItemServiceConversionRepository
    extends JpaRepository<OpenItemServiceConversion, UUID> {

    Optional<OpenItemServiceConversion> findByPlanIdAndSourceTypeAndSourceId(
        UUID planId,
        OpenItemServiceConversion.SourceType sourceType,
        UUID sourceId
    );

    List<OpenItemServiceConversion> findAllByPlanIdOrderByCreatedAtDesc(UUID planId);
}
