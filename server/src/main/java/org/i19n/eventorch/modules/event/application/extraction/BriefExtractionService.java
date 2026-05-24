package org.i19n.eventorch.modules.event.application.extraction;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.application.extraction.model.BriefExtractionResult;
import org.i19n.eventorch.modules.event.application.extraction.port.CorporateEventAIPort;
import org.i19n.eventorch.modules.event.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.domain.planning.ExtractionResult;
import org.i19n.eventorch.modules.event.domain.planning.PlanningBrief;
import org.i19n.eventorch.modules.event.infrastructure.repository.ExtractionResultRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlanningBriefRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.UUID;

import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
@Slf4j
public class BriefExtractionService {

    private final CorporateEventAIPort aiPort;
    private final PlanningBriefRepository briefRepository;
    private final ExtractionResultRepository extractionRepository;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional
    public PlanningBrief createBrief(UUID organizationId, UUID createdBy, String rawText,
                                      String sourceType, UUID eventId) {
        PlanningBrief brief = new PlanningBrief();
        brief.setId(UUID.randomUUID());
        brief.setOrganizationId(organizationId);
        brief.setCreatedBy(createdBy);
        brief.setRawText(rawText);
        brief.setSourceType(sourceType != null ? sourceType : "PASTED");
        brief.setEventId(eventId);
        brief.setStatus(EventPlanStatus.DRAFT);
        brief.setCreatedAt(Instant.now());
        brief.setUpdatedAt(Instant.now());
        return briefRepository.save(brief);
    }

    @Transactional
    public ExtractionResult runExtraction(UUID briefId) {
        PlanningBrief brief = briefRepository.findById(briefId)
            .orElseThrow(() -> new IllegalArgumentException("Brief not found: " + briefId));

        if (brief.getRawText() == null || brief.getRawText().isBlank()) {
            log.warn("No raw text to extract for brief {}", briefId);
            return saveEmptyResult(briefId);
        }

        brief.setStatus(EventPlanStatus.EXTRACTION_PENDING);
        brief.setUpdatedAt(Instant.now());
        briefRepository.save(brief);

        CorporateEventAIPort.ExtractionPrompt prompt =
            new CorporateEventAIPort.ExtractionPrompt(brief.getRawText(), brief.getSourceType());

        BriefExtractionResult aiResult = aiPort.extract(prompt);

        ExtractionResult result = new ExtractionResult();
        result.setId(UUID.randomUUID());
        result.setBriefId(briefId);
        result.setRawAiResponse(serialize(aiResult));
        result.setParsedJson(serialize(aiResult));
        result.setConfidence(aiResult.overallConfidence() != null
            ? aiResult.overallConfidence()
            : BigDecimal.ZERO);
        result.setStatus(aiResult.isEmpty()
            ? EventPlanStatus.FAILED_EXTRACTION
            : EventPlanStatus.EXTRACTION_COMPLETE);
        result.setCreatedAt(Instant.now());
        result.setUpdatedAt(Instant.now());
        ExtractionResult saved = extractionRepository.save(result);

        brief.setStatus(aiResult.isEmpty()
            ? EventPlanStatus.FAILED_EXTRACTION
            : EventPlanStatus.EXTRACTION_COMPLETE);
        brief.setUpdatedAt(Instant.now());
        briefRepository.save(brief);

        return saved;
    }

    public BriefExtractionResult getExtractionData(UUID briefId) {
        return extractionRepository.findByBriefId(briefId)
            .map(r -> deserialize(r.getParsedJson(), BriefExtractionResult.class))
            .orElse(BriefExtractionResult.empty());
    }

    private ExtractionResult saveEmptyResult(UUID briefId) {
        ExtractionResult result = new ExtractionResult();
        result.setId(UUID.randomUUID());
        result.setBriefId(briefId);
        result.setParsedJson("{}");
        result.setConfidence(BigDecimal.ZERO);
        result.setStatus(EventPlanStatus.FAILED_EXTRACTION);
        result.setCreatedAt(Instant.now());
        result.setUpdatedAt(Instant.now());
        return extractionRepository.save(result);
    }

    private String serialize(Object obj) {
        try { return objectMapper.writeValueAsString(obj); }
        catch (Exception e) { return "{}"; }
    }

    private <T> T deserialize(String json, Class<T> clazz) {
        try { return objectMapper.readValue(json, clazz); }
        catch (Exception e) { return null; }
    }
}
