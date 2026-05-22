package org.i19n.eventorch.modules.event.application.plan;

import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

@Component
public class PlanDraftMerger {

    private static final double AI_CONFIDENCE_THRESHOLD = 0.65;

    public PlanAgentDraft merge(
        PlanAgentDraft currentDraft,
        PlanAgentInterpretation aiInterpretation,
        PlanAgentInterpretation fallbackInterpretation
    ) {
        PlanAgentDraft current = currentDraft == null ? null : currentDraft.withDefaults();
        PlanAgentInterpretation ai = aiInterpretation == null
            ? PlanAgentInterpretation.empty()
            : aiInterpretation.withDefaults();
        PlanAgentExtractedFields aiFields = ai.extractedFields();
        PlanAgentFieldConfidence confidence = ai.confidence();
        PlanAgentExtractedFields fallbackFields = fallbackInterpretation == null
            ? PlanAgentExtractedFields.empty()
            : fallbackInterpretation.withDefaults().extractedFields();

        EventType eventType = firstNonNull(
            current == null ? null : current.eventType(),
            trusted(aiFields.eventType(), confidence.eventType()),
            fallbackFields.eventType()
        );
        String location = firstPresent(
            current == null ? null : current.location(),
            trusted(aiFields.location(), confidence.location()),
            fallbackFields.location()
        );
        Integer attendeeCount = firstNonNull(
            current == null ? null : current.attendeeCount(),
            trusted(aiFields.attendeeCount(), confidence.attendeeCount()),
            fallbackFields.attendeeCount()
        );
        BigDecimal planningBudget = firstNonNull(
            current == null ? null : current.planningBudget(),
            trusted(aiFields.planningBudget(), confidence.planningBudget()),
            fallbackFields.planningBudget()
        );
        LocalDate eventDate = firstNonNull(
            current == null ? null : current.eventDate(),
            trusted(aiFields.eventDate(), confidence.eventDate()),
            fallbackFields.eventDate()
        );
        PlanComplexity complexity = firstNonNull(
            current == null ? null : current.complexity(),
            trusted(aiFields.complexity(), confidence.complexity()),
            fallbackFields.complexity()
        );
        List<String> customServices = current == null ? List.of() : current.customServices();

        return new PlanAgentDraft(
            eventType,
            location,
            attendeeCount,
            planningBudget,
            eventDate,
            complexity == null ? PlanComplexity.STANDARD : complexity,
            customServices
        );
    }

    private <T> T trusted(T value, Double confidence) {
        if (value == null || confidence == null || confidence < AI_CONFIDENCE_THRESHOLD) {
            return null;
        }
        return value;
    }

    @SafeVarargs
    private <T> T firstNonNull(T... values) {
        for (T value : values) {
            if (value != null) {
                return value;
            }
        }
        return null;
    }

    private String firstPresent(String... values) {
        for (String value : values) {
            if (value != null && !value.isBlank()) {
                return value.trim();
            }
        }
        return null;
    }
}
