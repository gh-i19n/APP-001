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
        Instant updatedAt
    ) {}

    public List<FieldMetadataDto> getFieldMetadata(UUID eventId) {
        return fieldMetadataRepository.findByEventIdOrderByFieldPathAsc(eventId).stream()
            .map(m -> new FieldMetadataDto(
                m.getId(),
                m.getFieldPath(),
                m.getSource().name(),
                m.getConfirmationStatus().name(),
                m.getConfidence(),
                m.getSourceEvidence(),
                m.getUpdatedAtMeta()
            ))
            .toList();
    }
}
