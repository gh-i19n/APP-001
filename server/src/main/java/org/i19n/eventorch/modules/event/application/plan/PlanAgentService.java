package org.i19n.eventorch.modules.event.application.plan;

import lombok.RequiredArgsConstructor;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
@RequiredArgsConstructor
public class PlanAgentService {

    private static final Pattern BUDGET_AMOUNT_PATTERN = Pattern.compile(
        "(?:budget|spend|cost|with)\\s*(?:of|is|around|about|:)?\\s*"
            + "(\\d{1,12}(?:,\\d{3})*(?:\\.\\d{1,2})?)\\s*"
            + "(million|m|billion|bn|thousand|k|naira|ngn)?",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern PERSONAL_BUDGET_AMOUNT_PATTERN = Pattern.compile(
        "(?:have|only|ony)\\D{0,8}"
            + "(\\d{1,12}(?:,\\d{3})*(?:\\.\\d{1,2})?)\\s*"
            + "(million|m|billion|bn|thousand|k|naira|ngn)",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern CURRENCY_AMOUNT_PATTERN = Pattern.compile(
        "\\b(\\d{1,12}(?:,\\d{3})*(?:\\.\\d{1,2})?)\\s*"
            + "(million|m|billion|bn|thousand|k|naira|ngn)\\b",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern ATTENDEE_PATTERN = Pattern.compile(
        "(\\d{1,6})\\s*(?:people|guests|attendees|pax)",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern DATE_PATTERN = Pattern.compile("\\b(20\\d{2}-\\d{2}-\\d{2})\\b");
    private static final Pattern MONTH_DATE_PATTERN = Pattern.compile(
        "\\b(?:on|for|happening)?\\s*"
            + "(january|february|march|april|may|june|july|august|september|october|november|december)"
            + "\\s+(\\d{1,2})(?:st|nd|rd|th)?(?:,)?(?:\\s+(20\\d{2}))?\\b",
        Pattern.CASE_INSENSITIVE
    );

    private final PlanningAgentGateway planningAgentGateway;

    public PlanAgentResponse continuePlanning(String message, PlanAgentDraft currentDraft) {
        PlanAgentDraft draft = merge(currentDraft == null ? null : currentDraft.withDefaults(), message);
        List<String> missingFields = missingFields(draft);
        boolean readyForPlan = missingFields.isEmpty();
        List<PlanAgentRecommendation> baselineServices = baselineServices(draft);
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
        String deterministicReply = deterministicReply(draft, missingFields);
        String nextQuestion = readyForPlan
            ? null
            : firstPresent(insight.nextQuestion(), nextQuestion(missingFields));
        String reply = readyForPlan ? deterministicReply : firstPresent(insight.reply(), deterministicReply);
        List<String> plannerQuestions = readyForPlan ? List.of() : insight.plannerQuestions();

        return new PlanAgentResponse(
            draft,
            reply,
            nextQuestion,
            readyForPlan,
            missingFields,
            recommendations,
            insight.budgetNotes(),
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

    private String recommendationKey(PlanAgentRecommendation recommendation) {
        return recommendation.name().trim().toLowerCase(Locale.ROOT);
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
        Matcher matcher = BUDGET_AMOUNT_PATTERN.matcher(message);
        if (!matcher.find()) {
            matcher = PERSONAL_BUDGET_AMOUNT_PATTERN.matcher(message);
            if (!matcher.find()) {
                matcher = CURRENCY_AMOUNT_PATTERN.matcher(message);
                if (!matcher.find()) {
                    return null;
                }
            }
        }
        return moneyValue(matcher.group(1), matcher.group(2));
    }

    private BigDecimal moneyValue(String rawAmount, String multiplier) {
        BigDecimal amount = new BigDecimal(rawAmount.replace(",", ""));
        if (multiplier == null) {
            return amount;
        }
        return switch (multiplier.toLowerCase(Locale.ROOT)) {
            case "million", "m" -> amount.multiply(BigDecimal.valueOf(1_000_000));
            case "billion", "bn" -> amount.multiply(BigDecimal.valueOf(1_000_000_000));
            case "thousand", "k" -> amount.multiply(BigDecimal.valueOf(1_000));
            case "naira", "ngn" -> amount;
            default -> amount;
        };
    }

    private LocalDate eventDateFrom(String message) {
        Matcher matcher = DATE_PATTERN.matcher(message);
        if (matcher.find()) {
            return LocalDate.parse(matcher.group(1));
        }

        Matcher monthMatcher = MONTH_DATE_PATTERN.matcher(message);
        if (!monthMatcher.find()) {
            return null;
        }
        int month = monthNumber(monthMatcher.group(1));
        int day = Integer.parseInt(monthMatcher.group(2));
        int year = monthMatcher.group(3) == null
            ? inferredYear(month, day)
            : Integer.parseInt(monthMatcher.group(3));
        return LocalDate.of(year, month, day);
    }

    private int inferredYear(int month, int day) {
        LocalDate today = LocalDate.now();
        LocalDate candidate = LocalDate.of(today.getYear(), month, day);
        return candidate.isBefore(today) ? today.getYear() + 1 : today.getYear();
    }

    private int monthNumber(String month) {
        return switch (month.toLowerCase(Locale.ROOT)) {
            case "january" -> 1;
            case "february" -> 2;
            case "march" -> 3;
            case "april" -> 4;
            case "may" -> 5;
            case "june" -> 6;
            case "july" -> 7;
            case "august" -> 8;
            case "september" -> 9;
            case "october" -> 10;
            case "november" -> 11;
            case "december" -> 12;
            default -> throw new IllegalArgumentException("Unsupported month: " + month);
        };
    }

    private String locationFrom(String message) {
        String normalized = message.trim();
        Matcher matcher = Pattern.compile(
            "\\bin\\s+([A-Za-z][A-Za-z\\s'-]{1,40}?)(?=\\s+(?:with|for|on|and|budget|attendees|guests|people|pax)\\b|[,.]|$)",
            Pattern.CASE_INSENSITIVE
        ).matcher(normalized);
        if (matcher.find()) {
            return matcher.group(1).trim();
        }

        Matcher venuePhraseMatcher = Pattern.compile(
            "\\b(?:using|use|at|venue(?:\\s+is)?|venue:)\\s+"
                + "([A-Za-z][A-Za-z\\s'-]{1,60}?(?:hall|centre|center|hotel|venue|grounds?|arena|auditorium|church|mosque|town hall))"
                + "(?=\\s*(?:,|\\.|$|with\\b|for\\b|and\\b|indoor\\b|outdoor\\b|budget\\b))",
            Pattern.CASE_INSENSITIVE
        ).matcher(normalized);
        if (venuePhraseMatcher.find()) {
            return venuePhraseMatcher.group(1).trim();
        }

        Matcher directLocationMatcher = Pattern.compile(
            "^\\s*([A-Za-z][A-Za-z\\s'-]{1,40}?\\b(?:nigeria|state|town|city)?)"
                + "(?=\\s*(?:,|\\.|$|venue\\b|town hall\\b|indoor\\b|outdoor\\b))",
            Pattern.CASE_INSENSITIVE
        ).matcher(normalized);
        if (!directLocationMatcher.find()) {
            return null;
        }
        String location = directLocationMatcher.group(1).trim();
        if (location.length() < 3 || eventTypeFrom(location) != null) {
            return null;
        }
        return location;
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
