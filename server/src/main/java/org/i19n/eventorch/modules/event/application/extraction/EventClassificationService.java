package org.i19n.eventorch.modules.event.application.extraction;

import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.application.extraction.model.BriefExtractionResult;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventClassification;
import org.i19n.eventorch.modules.event.application.extraction.port.CorporateEventAIPort;
import org.i19n.eventorch.modules.event.domain.enums.CorporateEventSubtype;
import org.i19n.eventorch.modules.event.domain.enums.EventPlanStatus;
import org.i19n.eventorch.modules.event.domain.planning.CorporateEventPlan;
import org.i19n.eventorch.modules.event.domain.planning.PlanningBrief;
import org.i19n.eventorch.modules.event.infrastructure.repository.CorporateEventPlanRepository;
import org.i19n.eventorch.modules.event.infrastructure.repository.PlanningBriefRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import java.util.UUID;

import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

@Service
@RequiredArgsConstructor
@Slf4j
public class EventClassificationService {

    private final CorporateEventAIPort aiPort;
    private final PlanningBriefRepository briefRepository;
    private final CorporateEventPlanRepository planRepository;
    private final BriefExtractionService extractionService;
    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    @Transactional
    public CorporateEventClassification classifyBrief(UUID briefId) {
        PlanningBrief brief = briefRepository.findById(briefId)
            .orElseThrow(() -> new IllegalArgumentException("Brief not found: " + briefId));

        BriefExtractionResult extraction = extractionService.getExtractionData(briefId);

        CorporateEventAIPort.ClassificationPrompt prompt =
            new CorporateEventAIPort.ClassificationPrompt(brief.getRawText(), extraction);

        CorporateEventClassification classification = aiPort.classify(prompt);

        if (!classification.isCorporateEvent()) {
            brief.setStatus(EventPlanStatus.UNSUPPORTED_EVENT_TYPE);
            brief.setUpdatedAt(Instant.now());
            briefRepository.save(brief);
            return classification;
        }

        CorporateEventPlan plan = planRepository.findByBriefId(briefId)
            .or(() -> brief.getEventId() != null
                ? planRepository.findFirstByEventIdOrderByCreatedAtDesc(brief.getEventId())
                : Optional.empty())
            .orElseGet(() -> createPlan(brief, classification));

        plan.setBriefId(brief.getId());

        plan.setCategory(classification.category());
        if (classification.primarySubtype() != null) {
            try {
                plan.setPrimarySubtype(
                    CorporateEventSubtype.valueOf(classification.primarySubtype()));
            } catch (IllegalArgumentException e) {
                log.warn("Unknown primary subtype: {}", classification.primarySubtype());
            }
        }
        plan.setSecondarySubtypes(serialize(classification.secondarySubtypes()));
        plan.setClassificationConfidence(classification.confidence());
        plan.setClassificationReason(classification.reason());
        plan.setStatus(classification.isCorporateEvent()
            ? EventPlanStatus.EXTRACTION_COMPLETE
            : EventPlanStatus.UNSUPPORTED_EVENT_TYPE);
        plan.setUpdatedAt(Instant.now());
        planRepository.save(plan);

        brief.setStatus(plan.getStatus());
        brief.setUpdatedAt(Instant.now());
        briefRepository.save(brief);

        return classification;
    }

    public CorporateEventPlan getPlan(UUID briefId) {
        return planRepository.findByBriefId(briefId).orElse(null);
    }

    private CorporateEventPlan createPlan(PlanningBrief brief,
                                          CorporateEventClassification classification) {
        CorporateEventPlan plan = new CorporateEventPlan();
        plan.setId(UUID.randomUUID());
        plan.setBriefId(brief.getId());
        plan.setEventId(brief.getEventId());
        plan.setCategory(classification.category());
        plan.setCreatedBy(brief.getCreatedBy());
        plan.setStatus(EventPlanStatus.EXTRACTION_COMPLETE);
        plan.setCreatedAt(Instant.now());
        plan.setUpdatedAt(Instant.now());
        return planRepository.save(plan);
    }

    private String serialize(Object obj) {
        try { return objectMapper.writeValueAsString(obj); }
        catch (Exception e) { return "[]"; }
    }
}
