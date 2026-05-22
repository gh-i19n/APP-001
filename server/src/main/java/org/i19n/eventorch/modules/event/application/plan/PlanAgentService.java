package org.i19n.eventorch.modules.event.application.plan;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class PlanAgentService {

    private static final Pattern MONEY_PATTERN = Pattern.compile(
        "(?:budget|spend|cost|with)\\D{0,12}(\\d{1,12}(?:,\\d{3})*(?:\\.\\d{1,2})?)",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern ATTENDEE_PATTERN = Pattern.compile(
        "(\\d{1,6})\\s*(?:people|guests|attendees|pax)",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern DATE_PATTERN = Pattern.compile("\\b(20\\d{2}-\\d{2}-\\d{2})\\b");

    private final PlanningAgentGateway planningAgentGateway;

    public PlanAgentResponse continuePlanning(String message, PlanAgentDraft currentDraft) {
        PlanAgentDraft draft = merge(currentDraft == null ? null : currentDraft.withDefaults(), message);
        List<String> missingFields = missingFields(draft);
        List<PlanAgentRecommendation> baselineServices = baselineServices(draft);
        PlanningAgentGateway.PlanningAgentInsight insight = planningAgentGateway.advise(
            new PlanningAgentGateway.PlanningAgentPrompt(
                message,
                draft,
                baselineServices,
                missingFields
            )
        );
        List<PlanAgentRecommendation> recommendations = new ArrayList<>(baselineServices);
        recommendations.addAll(insight.suggestedServices());
        String nextQuestion = firstPresent(insight.nextQuestion(), nextQuestion(missingFields));
        String reply = firstPresent(insight.reply(), deterministicReply(draft, missingFields));

        return new PlanAgentResponse(
            draft,
            reply,
            nextQuestion,
            missingFields.isEmpty(),
            missingFields,
            List.copyOf(recommendations),
            insight.budgetNotes(),
            insight.plannerQuestions(),
            planningAgentGateway.providerName()
        );
    }

    private PlanAgentDraft merge(PlanAgentDraft draft, String message) {
        EventType eventType = firstNonNull(draft == null ? null : draft.eventType(), eventTypeFrom(message));
        String location = firstPresent(draft == null ? null : draft.location(), locationFrom(message));
        Integer attendeeCount = firstNonNull(draft == null ? null : draft.attendeeCount(), attendeeCountFrom(message));
        BigDecimal planningBudget = firstNonNull(
            draft == null ? null : draft.planningBudget(),
            planningBudgetFrom(message)
        );
        LocalDate eventDate = firstNonNull(draft == null ? null : draft.eventDate(), eventDateFrom(message));
        PlanComplexity complexity = firstNonNull(
            draft == null ? null : draft.complexity(),
            complexityFrom(message)
        );
        List<String> customServices = draft == null ? List.of() : draft.customServices();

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

    private List<String> missingFields(PlanAgentDraft draft) {
        List<String> missing = new ArrayList<>();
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

    private String deterministicReply(PlanAgentDraft draft, List<String> missingFields) {
        if (!missingFields.isEmpty()) {
            return "I can help shape the event plan. I have some details, but need a little more before recommending services.";
        }
        return "I have enough to produce a first service plan. Review the recommended baseline services and add any custom services you already know you need.";
    }

    private String nextQuestion(List<String> missingFields) {
        if (missingFields.contains("eventType")) return "What type of event are you planning?";
        if (missingFields.contains("attendeeCount")) return "How many attendees should we plan for?";
        if (missingFields.contains("planningBudget")) return "What planning budget should the event stay within?";
        if (missingFields.contains("location")) return "Where will the event take place?";
        return null;
    }

    private EventType eventTypeFrom(String message) {
        String normalized = normalize(message);
        if (normalized.contains("product launch")) return EventType.PRODUCT_LAUNCH;
        if (normalized.contains("wedding")) return EventType.WEDDING;
        if (normalized.contains("conference") || normalized.contains("summit")) return EventType.CONFERENCE;
        if (normalized.contains("festival")) return EventType.FESTIVAL;
        if (normalized.contains("training") || normalized.contains("bootcamp")) return EventType.TRAINING_BOOTCAMP;
        if (normalized.contains("corporate")) return EventType.CORPORATE_EVENT;
        return null;
    }

    private PlanComplexity complexityFrom(String message) {
        String normalized = normalize(message);
        if (normalized.contains("simple") || normalized.contains("lean")) return PlanComplexity.SIMPLE;
        if (normalized.contains("premium") || normalized.contains("comprehensive")) {
            return PlanComplexity.COMPREHENSIVE;
        }
        return null;
    }

    private Integer attendeeCountFrom(String message) {
        Matcher matcher = ATTENDEE_PATTERN.matcher(message);
        if (!matcher.find()) return null;
        return Integer.parseInt(matcher.group(1).replace(",", ""));
    }

    private BigDecimal planningBudgetFrom(String message) {
        Matcher matcher = MONEY_PATTERN.matcher(message);
        if (!matcher.find()) return null;
        return new BigDecimal(matcher.group(1).replace(",", ""));
    }

    private LocalDate eventDateFrom(String message) {
        Matcher matcher = DATE_PATTERN.matcher(message);
        if (!matcher.find()) return null;
        return LocalDate.parse(matcher.group(1));
    }

    private String locationFrom(String message) {
        String normalized = message.trim();
        Matcher matcher = Pattern.compile(
            "\\bin\\s+([A-Za-z][A-Za-z\\s'-]{1,40}?)(?=\\s+(?:with|for|on|and|budget|attendees|guests|people|pax)\\b|[,.]|$)",
            Pattern.CASE_INSENSITIVE
        ).matcher(normalized);
        if (!matcher.find()) return null;
        return matcher.group(1).trim();
    }

    private String normalize(String message) {
        return message == null ? "" : message.toLowerCase(Locale.ROOT);
    }

    private <T> T firstNonNull(T first, T second) {
        return first != null ? first : second;
    }

    private String firstPresent(String first, String second) {
        return first != null && !first.isBlank() ? first : second;
    }
}
