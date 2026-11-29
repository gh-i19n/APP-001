package org.i19n.eventorch.modules.event.planning.application;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.intake.infrastructure.repository.EventFieldMetadataRepository;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.UUID;

@Service
@RequiredArgsConstructor
public class EventFieldMetadataQueryService {

    private final EventFieldMetadataRepository fieldMetadataRepository;

    public record FieldMetadataDto(
        UUID id,
        String fieldPath,
        String source,
        String confirmationStatus,
        BigDecimal confidence,
        String sourceEvidence,
        Instant updatedAt,
        UUID sourceDocumentId,
        String authoringOrigin,
        String authoringDisposition
    ) {}

    public List<FieldMetadataDto> getFieldMetadata(UUID eventId) {
        var newest = new java.util.LinkedHashMap<String,org.i19n.eventorch.modules.event.intake.domain.planning.EventFieldMetadata>();
        fieldMetadataRepository.findByEventIdOrderByFieldPathAsc(eventId).stream()
            .sorted(java.util.Comparator.comparing(org.i19n.eventorch.modules.event.intake.domain.planning.EventFieldMetadata::getUpdatedAtMeta).reversed())
            .forEach(m -> newest.putIfAbsent(org.i19n.eventorch.modules.event.intake.application.extraction.BriefFactCompiler.PATHS.getOrDefault(m.getFieldPath(),m.getFieldPath()), m));
        return newest.values().stream()
            .map(m -> new FieldMetadataDto(
                m.getId(),
                m.getFieldPath(),
                m.getSource().name(),
                m.getConfirmationStatus().name(),
                m.getConfidence(),
                m.getSourceEvidence(),
                m.getUpdatedAtMeta(),
                m.getSourceBriefId(),
                m.getAuthoringOrigin(),
                m.getAuthoringDisposition()
            ))
            .toList();
    }
}
