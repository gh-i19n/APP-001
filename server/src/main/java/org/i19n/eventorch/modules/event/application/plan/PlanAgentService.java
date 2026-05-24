package org.i19n.eventorch.modules.event.application.plan;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.application.plan.enums.PlanAgentIntent;
import org.i19n.eventorch.modules.event.application.plan.enums.PlanComplexity;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentDraft;
import org.i19n.eventorch.modules.event.application.plan.model.EventTypeDefinition;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentInterpretation;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentRecommendation;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentResponse;
import org.i19n.eventorch.modules.event.application.plan.port.PlanningAgentGateway;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;

@Service
@RequiredArgsConstructor
public class PlanAgentService {

    private final PlanningAgentGateway planningAgentGateway;
    private final PlanFallbackInterpreter fallbackInterpreter;
    private final PlanDraftMerger draftMerger;

    public PlanAgentResponse continuePlanning(String message, PlanAgentDraft currentDraft) {
        PlanAgentDraft current = currentDraft == null ? null : currentDraft.withDefaults();
        PlanAgentInterpretation fallbackInterpretation = fallbackInterpreter.interpret(message);
        PlanAgentInterpretation aiInterpretation = planningAgentGateway.interpret(
            new PlanningAgentGateway.PlanningAgentPrompt(
                message,
                current,
                List.of(),
                missingFields(current)
            )
        );
        PlanAgentDraft draft = draftMerger.merge(current, aiInterpretation, fallbackInterpretation);
        List<String> missingFields = missingFields(draft);
        boolean readyForPlan = missingFields.isEmpty();
        List<PlanAgentRecommendation> baselineServices = baselineServices(draft);
        PlanAgentIntent intent = resolvedIntent(fallbackInterpretation, aiInterpretation);
        boolean conversationalTurn = conversationalTurn(current, intent, draft);
        PlanningAgentGateway.PlanningAgentInsight insight = planningAgentGateway.advise(
            new PlanningAgentGateway.PlanningAgentPrompt(
                message,
                draft,
                baselineServices,
                missingFields
            )
        );
        List<PlanAgentRecommendation> recommendations = mergeRecommendations(
            baselineServices,
            insight.suggestedServices()
        );
        String reply = replyFor(draft, missingFields, intent, conversationalTurn, insight);
        String nextQuestion = readyForPlan || conversationalTurn
            ? null
            : firstPresent(nextQuestion(missingFields), insight.nextQuestion());
        List<String> plannerQuestions = List.of();

        return new PlanAgentResponse(
            draft,
            reply,
            nextQuestion,
            readyForPlan,
            missingFields,
            recommendations,
            conversationalTurn ? List.of() : insight.budgetNotes(),
            plannerQuestions,
            planningAgentGateway.providerName()
        );
    }

    private List<PlanAgentRecommendation> mergeRecommendations(
        List<PlanAgentRecommendation> baselineServices,
        List<PlanAgentRecommendation> suggestedServices
    ) {
        Map<String, PlanAgentRecommendation> recommendations = new LinkedHashMap<>();
        for (PlanAgentRecommendation service : baselineServices) {
            recommendations.put(recommendationKey(service), service);
        }
        for (PlanAgentRecommendation service : suggestedServices) {
            recommendations.putIfAbsent(recommendationKey(service), service);
        }
        return List.copyOf(recommendations.values());
    }

    private boolean conversationalTurn(
        PlanAgentDraft currentDraft,
        PlanAgentIntent intent,
        PlanAgentDraft mergedDraft
    ) {
        return (currentDraft == null || noCapturedDetails(currentDraft))
            && noCapturedDetails(mergedDraft)
            && (intent == PlanAgentIntent.GREETING
                || intent == PlanAgentIntent.ASK_QUESTION
                || intent == PlanAgentIntent.UNKNOWN);
    }

    private PlanAgentIntent resolvedIntent(
        PlanAgentInterpretation fallbackInterpretation,
        PlanAgentInterpretation aiInterpretation
    ) {
        PlanAgentIntent aiIntent = aiInterpretation.withDefaults().intent();
        return aiIntent == PlanAgentIntent.UNKNOWN ? fallbackInterpretation.withDefaults().intent() : aiIntent;
    }

    private boolean noCapturedDetails(PlanAgentDraft draft) {
        return draft.eventType() == null
            && draft.eventName() == null
            && draft.location() == null
            && draft.attendeeCount() == null
            && draft.planningBudget() == null
            && draft.eventDate() == null;
    }

    private String recommendationKey(PlanAgentRecommendation recommendation) {
        return recommendation.name().trim().toLowerCase(Locale.ROOT);
    }

    private List<String> missingFields(PlanAgentDraft draft) {
        List<String> missing = new ArrayList<>();
        if (draft == null) {
            return List.of("eventType", "attendeeCount", "planningBudget", "location");
        }
        if (draft.eventType() == null) missing.add("eventType");
        if (draft.attendeeCount() == null) missing.add("attendeeCount");
        if (draft.planningBudget() == null) missing.add("planningBudget");
        if (draft.location() == null) missing.add("location");
        return List.copyOf(missing);
    }

    private List<PlanAgentRecommendation> baselineServices(PlanAgentDraft draft) {
        if (draft.eventType() == null || draft.attendeeCount() == null) {
            return List.of();
        }
        EventTypeDefinition definition = PlanTemplateCatalog.definitionFor(
            draft.eventType(),
            draft.complexity()
        );
        return definition.serviceTemplates()
            .stream()
            .map(template -> new PlanAgentRecommendation(
                template.getName(),
                serviceReason(template),
                estimateBudget(template, draft.attendeeCount()),
                true,
                "template"
            ))
            .toList();
    }

    private String serviceReason(PlanServiceTemplate template) {
        ServiceTiming timing = template.getTiming();
        return switch (timing) {
            case PRE_EVENT -> "Needed before event day to make the plan executable.";
            case EVENT_DAY -> "Needed on event day for delivery and guest experience.";
            case POST_EVENT -> "Needed after the event for closeout and reporting.";
            case HYBRID -> "Spans setup and live delivery, so it needs early coordination.";
        };
    }

    private BigDecimal estimateBudget(PlanServiceTemplate template, int attendeeCount) {
        return template.getBaseBudget()
            .add(template.getPerAttendeeBudget().multiply(BigDecimal.valueOf(attendeeCount)));
    }

    private String replyFor(
        PlanAgentDraft draft,
        List<String> missingFields,
        PlanAgentIntent intent,
        boolean conversationalTurn,
        PlanningAgentGateway.PlanningAgentInsight insight
    ) {
        if (conversationalTurn) {
            return firstPresent(insight.reply(), conversationalFallback(intent));
        }
        if (!missingFields.isEmpty()) {
            return "I have " + capturedDetails(draft) + ". I still need "
                + missingFieldLabels(missingFields) + " before recommending services.";
        }
        return "I have enough to produce a first service plan. Review the recommended baseline services "
            + "and add any custom services you already know you need.";
    }

    private String conversationalFallback(PlanAgentIntent intent) {
        if (intent == PlanAgentIntent.GREETING) {
            return "Hi. What type of event are you planning?";
        }
        return "Eventorch helps planners turn an event brief into a service plan, budget assumptions, "
            + "dependencies, readiness checks, and coordination tasks.";
    }

    private String capturedDetails(PlanAgentDraft draft) {
        List<String> details = new ArrayList<>();
        if (draft.eventName() != null) {
            details.add("\"" + draft.eventName() + "\"");
        }
        if (draft.eventType() != null) {
            details.add(eventTypeLabel(draft.eventType()));
        }
        if (draft.attendeeCount() != null) {
            details.add(draft.attendeeCount().toString() + " attendees");
        }
        if (draft.planningBudget() != null) {
            details.add("budget " + draft.planningBudget().stripTrailingZeros().toPlainString());
        }
        if (draft.location() != null) {
            details.add("location " + draft.location());
        }
        if (draft.eventDate() != null) {
            details.add("date " + draft.eventDate());
        }
        return details.isEmpty() ? "the start of the event brief" : String.join(", ", details);
    }

    private String eventTypeLabel(EventType eventType) {
        return switch (eventType) {
            case CORPORATE_EVENT -> "a corporate event";
            case WEDDING -> "a wedding";
            case CONFERENCE -> "a conference";
            case FESTIVAL -> "a festival";
            case TRAINING_BOOTCAMP -> "a training bootcamp";
            case PRODUCT_LAUNCH -> "a product launch";
            case INTERNAL_OPS -> "an internal operations event";
            case OTHER -> "a social or custom event";
        };
    }

    private String missingFieldLabels(List<String> missingFields) {
        return missingFields.stream()
            .map(this::missingFieldLabel)
            .reduce((first, second) -> first + " and " + second)
            .orElse("more details");
    }

    private String missingFieldLabel(String field) {
        return switch (field) {
            case "eventType" -> "the event type";
            case "attendeeCount" -> "the attendee count";
            case "planningBudget" -> "the planning budget";
            case "location" -> "the location";
            default -> field;
        };
    }

    private String nextQuestion(List<String> missingFields) {
        if (missingFields.contains("eventType")) return "What type of event are you planning?";
        if (missingFields.contains("attendeeCount")) return "How many attendees should we plan for?";
        if (missingFields.contains("planningBudget")) return "What planning budget should the event stay within?";
        if (missingFields.contains("location")) return "Where will the event take place?";
        return null;
    }

    private String firstPresent(String first, String second) {
        return first != null && !first.isBlank() ? first : second;
    }
}
