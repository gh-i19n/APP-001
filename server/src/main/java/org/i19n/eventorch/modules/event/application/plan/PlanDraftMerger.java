package org.i19n.eventorch.modules.event.application.plan;

import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentDraft;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentExtractedFields;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentFieldConfidence;
import org.i19n.eventorch.modules.event.application.plan.enums.PlanComplexity;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentInterpretation;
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

        String eventName = firstPresent(
            fallbackFields.eventName(),
            current == null ? null : current.eventName()
        );
        EventType eventType = firstNonNull(
            trusted(aiFields.eventType(), confidence.eventType()),
            fallbackFields.eventType(),
            current == null ? null : current.eventType()
        );
        String location = firstPresent(
            plausibleAiLocation(aiFields.location(), confidence.location()),
            current == null ? null : current.location(),
            fallbackFields.location()
        );
        Integer attendeeCount = firstNonNull(
            trusted(aiFields.attendeeCount(), confidence.attendeeCount()),
            fallbackFields.attendeeCount(),
            current == null ? null : current.attendeeCount()
        );
        BigDecimal planningBudget = firstNonNull(
            trusted(aiFields.planningBudget(), confidence.planningBudget()),
            fallbackFields.planningBudget(),
            current == null ? null : current.planningBudget()
        );
        LocalDate eventDate = firstNonNull(
            trusted(aiFields.eventDate(), confidence.eventDate()),
            fallbackFields.eventDate(),
            current == null ? null : current.eventDate()
        );
        PlanComplexity complexity = firstNonNull(
            trusted(aiFields.complexity(), confidence.complexity()),
            fallbackFields.complexity(),
            current == null ? null : current.complexity()
        );
        List<String> customServices = current == null ? List.of() : current.customServices();

        return new PlanAgentDraft(
            eventName,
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

    private String plausibleAiLocation(String value, Double confidence) {
        String trusted = trusted(value, confidence);
        return PlanFallbackInterpreter.isPlausibleLocation(trusted) ? trusted : null;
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
