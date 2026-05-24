package org.i19n.eventorch.modules.event.application.plan;

import org.i19n.eventorch.modules.event.application.plan.enums.PlanAgentIntent;
import org.i19n.eventorch.modules.event.application.plan.enums.PlanComplexity;
import org.i19n.eventorch.modules.event.application.plan.model.BriefInterpretation;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentExtractedFields;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentFieldConfidence;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentInterpretation;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Component
public class PlanFallbackInterpreter {

    private static final String MONEY_AMOUNT =
        "(?:[\\u00a3$\\u20ac\\u20a6]\\s*)?(\\d{1,12}(?:,\\d{3})*(?:\\.\\d{1,2})?)\\s*"
            + "(million|m|billion|bn|thousand|k|naira|ngn|gbp|pounds?)?";
    private static final Pattern MONEY_RANGE_PATTERN = Pattern.compile(
        MONEY_AMOUNT + "(?:\\s*[\\u2013\\u2014-]\\s*" + MONEY_AMOUNT + ")?",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern ATTENDANCE_RANGE_PATTERN = Pattern.compile(
        "(\\d{1,6}(?:,\\d{3})*(?:\\.\\d{1,2})?)\\s*(k)?"
            + "(?:\\s*[\\u2013\\u2014-]\\s*(\\d{1,6}(?:,\\d{3})*(?:\\.\\d{1,2})?)\\s*(k)?)?",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern BUDGET_AMOUNT_PATTERN = Pattern.compile(
        "(?:budget|spend|cost)\\s*(?:of|is|around|about|:)?\\s*"
            + MONEY_AMOUNT,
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
    private static final String ATTENDEE_NOUNS =
        "people|persons|guests?|attendees|pax|participants|delegates|invitees|"
            + "kids|children|students|pupils|learners|staff|teachers|parents|audience|crowd|"
            + "viewers?";
    private static final Pattern ATTENDEE_NUMBER_THEN_NOUN_PATTERN = Pattern.compile(
        "\\b(?:about|around|roughly|approximately|approx\\.?|estimated|estimate(?:d)?|"
            + "thats\\s+about|that's\\s+about)?\\s*"
            + "(\\d{1,6}(?:,\\d{3})*(?:\\.\\d{1,2})?)\\s*(k)?\\s+"
            + "(?:in[-\\s]?house\\s+)?"
            + "(?:" + ATTENDEE_NOUNS + ")\\b",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern ATTENDEE_NOUN_THEN_NUMBER_PATTERN = Pattern.compile(
        "\\b(?:" + ATTENDEE_NOUNS + ")\\b\\D{0,24}"
            + "(\\d{1,6}(?:,\\d{3})*(?:\\.\\d{1,2})?)\\s*(k)?\\b",
        Pattern.CASE_INSENSITIVE
    );
    private static final Pattern DATE_PATTERN = Pattern.compile("\\b(20\\d{2}-\\d{2}-\\d{2})\\b");
    private static final Pattern MONTH_DATE_PATTERN = Pattern.compile(
        "\\b(?:on|for|happening)?\\s*"
            + "(january|february|march|april|may|june|july|august|september|october|november|december)"
            + "\\s+(\\d{1,2})(?:st|nd|rd|th)?,?(?:\\s+(20\\d{2}))?\\b",
        Pattern.CASE_INSENSITIVE
    );

    public PlanAgentInterpretation interpret(String message) {
        return new PlanAgentInterpretation(
            intentFrom(message),
            new PlanAgentExtractedFields(
                eventNameFrom(message),
                eventTypeFrom(message),
                locationFrom(message),
                attendeeCountFrom(message),
                planningBudgetFrom(message),
                eventDateFrom(message),
                complexityFrom(message),
                java.util.List.of()
            ),
            highConfidenceForDeterministicFields(),
            java.util.List.of(),
            null
        );
    }

    private PlanAgentFieldConfidence highConfidenceForDeterministicFields() {
        return new PlanAgentFieldConfidence(1.0, 1.0, 1.0, 1.0, 1.0, 1.0);
    }

    private PlanAgentIntent intentFrom(String message) {
        String normalized = normalize(message).trim();
        if (
            normalized.contains("what does this app do")
                || normalized.contains("what is eventorch")
                || normalized.contains("how does this app work")
                || normalized.contains("how does eventorch work")
        ) {
            return PlanAgentIntent.ASK_QUESTION;
        }
        return switch (normalized) {
            case "hi", "hello", "hey", "sup", "hello there", "hi there", "good morning",
                 "good afternoon", "good evening" -> PlanAgentIntent.GREETING;
            default -> PlanAgentIntent.UPDATE_DRAFT;
        };
    }

    private EventType eventTypeFrom(String message) {
        String normalized = normalize(message);
        if (matchesProductLaunchKeyword(normalized)) return EventType.PRODUCT_LAUNCH;
        if (normalized.contains("wedding")) return EventType.WEDDING;
        if (normalized.contains("conference") || normalized.contains("summit")) return EventType.CONFERENCE;
        if (normalized.contains("festival")) return EventType.FESTIVAL;
        if (normalized.contains("training") || normalized.contains("bootcamp")) return EventType.TRAINING_BOOTCAMP;
        if (matchesCorporateKeyword(normalized)) return EventType.CORPORATE_EVENT;
        if (
            normalized.contains("birthday")
                || normalized.contains("birtday")
                || normalized.contains("party")
                || normalized.contains("gathering")
        ) {
            return EventType.OTHER;
        }
        return null;
    }

    public BriefInterpretation interpretBrief(String brief) {
        PlanAgentInterpretation interpretation = interpret(brief).withDefaults();
        PlanAgentExtractedFields fields = interpretation.extractedFields();
        return new BriefInterpretation(
            fields.eventName(),
            fields.eventType(),
            fields.eventDate(),
            null,
            fields.location(),
            null,
            fields.attendeeCount(),
            fields.planningBudget(),
            null,
            brief,
            List.of(),
            List.of(),
            fields.customServices(),
            brief
        ).withDefaults();
    }

    private String eventNameFrom(String message) {
        for (LabeledValue labeledValue : labeledValues(message)) {
            if (!isEventNameLabel(labeledValue.label())) {
                continue;
            }
            String value = stripTrailingSectionDecoration(labeledValue.value());
            if (!value.startsWith("[")) {
                return value;
            }
        }
        return null;
    }

    private boolean matchesCorporateKeyword(String normalized) {
        return normalized.contains("corporate")
            || normalized.contains("corparate")
            || normalized.contains("coperate")
            || normalized.contains("corprate")
            || normalized.contains("corproate")
            || normalized.contains("corperate")
            || normalized.contains("coorporate");
    }

    private boolean matchesProductLaunchKeyword(String normalized) {
        return normalized.contains("product launch")
            || normalized.contains("brand launch")
            || normalized.contains("launch event")
            || normalized.contains("launch party")
            || normalized.contains("relaunch")
            || normalized.contains("re-launch")
            || normalized.contains("re launch")
            || normalized.contains("brand activation")
            || normalized.contains("product activation")
            || normalized.contains("experiential launch")
            || normalized.contains("experiencial launch")
            || normalized.contains("inhouse launch")
            || normalized.contains("in-house launch")
            || normalized.contains("in house launch");
    }

    private PlanComplexity complexityFrom(String message) {
        String normalized = normalize(message);
        if (
            normalized.contains("simple")
                || normalized.contains("lean")
                || normalized.contains("casual")
        ) {
            return PlanComplexity.SIMPLE;
        }
        if (normalized.contains("premium") || normalized.contains("comprehensive")) {
            return PlanComplexity.COMPREHENSIVE;
        }
        return null;
    }

    private Integer attendeeCountFrom(String message) {
        List<LabeledValue> attendanceLabels = labeledValues(message)
            .stream()
            .filter(value -> isAttendanceLabel(value.label()))
            .toList();
        List<Integer> inPersonCounts = attendanceLabels.stream()
            .filter(value -> isInPersonAttendanceLabel(value.label()))
            .map(value -> attendanceValue(value.value()))
            .filter(value -> value != null)
            .toList();
        if (!inPersonCounts.isEmpty()) {
            return inPersonCounts.stream().max(Comparator.naturalOrder()).orElse(null);
        }
        List<Integer> labeledCounts = attendanceLabels.stream()
            .map(value -> attendanceValue(value.value()))
            .filter(value -> value != null)
            .toList();
        if (!labeledCounts.isEmpty()) {
            return labeledCounts.stream().max(Comparator.naturalOrder()).orElse(null);
        }

        Matcher matcher = ATTENDEE_NUMBER_THEN_NOUN_PATTERN.matcher(message);
        if (matcher.find()) {
            return attendeeValue(matcher.group(1), matcher.group(2));
        }

        matcher = ATTENDEE_NOUN_THEN_NUMBER_PATTERN.matcher(message);
        if (!matcher.find()) return null;
        return attendeeValue(matcher.group(1), matcher.group(2));
    }

    private Integer attendeeValue(String rawAmount, String multiplier) {
        BigDecimal amount = new BigDecimal(rawAmount.replace(",", ""));
        if (multiplier != null) {
            amount = amount.multiply(BigDecimal.valueOf(1_000));
        }
        return amount.intValue();
    }

    private BigDecimal planningBudgetFrom(String message) {
        for (LabeledValue labeledValue : labeledValues(message)) {
            if (!isBudgetLabel(labeledValue.label())) {
                continue;
            }
            BigDecimal value = moneyValueFromText(labeledValue.value());
            if (value != null) {
                return value;
            }
        }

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

    private BigDecimal moneyValueFromText(String value) {
        Matcher matcher = MONEY_RANGE_PATTERN.matcher(value);
        if (!matcher.find()) {
            return null;
        }
        return moneyRangeValue(matcher.group(1), matcher.group(2), matcher.group(3), matcher.group(4));
    }

    private Integer attendanceValue(String value) {
        Matcher matcher = ATTENDANCE_RANGE_PATTERN.matcher(value);
        if (!matcher.find()) {
            return null;
        }
        Integer lower = attendeeValue(matcher.group(1), matcher.group(2));
        Integer upper = matcher.group(3) == null
            ? lower
            : attendeeValue(matcher.group(3), matcher.group(4));
        return Math.max(lower, upper);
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
            case "naira", "ngn", "gbp", "pound", "pounds" -> amount;
            default -> amount;
        };
    }

    private BigDecimal moneyRangeValue(
        String lowerAmount,
        String lowerMultiplier,
        String upperAmount,
        String upperMultiplier
    ) {
        if (upperAmount == null) {
            return moneyValue(lowerAmount, lowerMultiplier);
        }
        String multiplier = upperMultiplier != null ? upperMultiplier : lowerMultiplier;
        return moneyValue(upperAmount, multiplier);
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
            "\\bin\\s+([A-Za-z][A-Za-z\\s'-]{1,40}?)"
                + "(?=\\s+(?:with|for|on|and|budget|attendees|guests|people|pax)\\b|[,.]|$)",
            Pattern.CASE_INSENSITIVE
        ).matcher(normalized);
        if (matcher.find()) {
            String candidate = matcher.group(1).trim();
            if (isPlausibleLocation(candidate)) {
                return candidate;
            }
        }

        Matcher directLocationMatcher = Pattern.compile(
            "^\\s*([A-Za-z][A-Za-z\\s'-]{1,40}?\\b(?:nigeria|state|town|city))"
                + "(?=\\s*(?:,|\\.|$|venue\\b|town hall\\b|indoor\\b|outdoor\\b))",
            Pattern.CASE_INSENSITIVE
        ).matcher(normalized);
        if (directLocationMatcher.find()) {
            String location = directLocationMatcher.group(1).trim();
            if (location.length() >= 3 && isPlausibleLocation(location) && eventTypeFrom(location) == null) {
                return location;
            }
        }

        Matcher venuePhraseMatcher = Pattern.compile(
            "\\b(?:using|use|at|venue(?:\\s+is)?|venue:)\\s+"
                + "([A-Za-z][A-Za-z\\s'-]{1,60}?"
                + "(?:hall|centre|center|hotel|venue|grounds?|arena|auditorium|church|mosque|town hall))"
                + "(?=\\s*(?:,|\\.|$|with\\b|for\\b|and\\b|indoor\\b|outdoor\\b|budget\\b))",
            Pattern.CASE_INSENSITIVE
        ).matcher(normalized);
        if (venuePhraseMatcher.find()) {
            String candidate = venuePhraseMatcher.group(1).trim();
            if (isPlausibleLocation(candidate)) {
                return candidate;
            }
        }

        Matcher looseVenueMatcher = Pattern.compile(
            "\\b([A-Za-z][A-Za-z\\s'-]{1,60}?"
                + "(?:hall|centre|center|hotel|venue|grounds?|arena|auditorium|church|mosque|town hall))"
                + "(?=\\s*(?:,|\\.|$|would\\b|will\\b|is\\b|sounds\\b|should\\b|for\\b|with\\b))",
            Pattern.CASE_INSENSITIVE
        ).matcher(normalized);
        if (looseVenueMatcher.find()) {
            String candidate = looseVenueMatcher.group(1).trim();
            if (isPlausibleLocation(candidate)) {
                return candidate;
            }
        }
        return null;
    }

    static boolean isPlausibleLocation(String value) {
        if (value == null || value.isBlank()) return false;
        return !isNonLocationPhrase(value) && !containsPeopleNoun(value);
    }

    private static boolean containsPeopleNoun(String value) {
        String normalized = normalize(value);
        return Pattern.compile("\\b(?:" + ATTENDEE_NOUNS + ")\\b").matcher(normalized).find();
    }

    private static boolean isNonLocationPhrase(String value) {
        String normalized = normalize(value).trim();
        return switch (normalized) {
            case "hi", "hello", "hey", "sup", "hello there", "good morning", "good afternoon",
                 "good evening", "hi there", "the entire school", "entire school",
                 "house", "the house", "house guest", "house guests",
                 "office", "the office", "the venue", "venue" -> true;
            default -> false;
        };
    }

    private static String normalize(String message) {
        return message == null ? "" : message.toLowerCase(Locale.ROOT);
    }

    private List<LabeledValue> labeledValues(String message) {
        if (message == null || message.isBlank()) {
            return List.of();
        }
        String[] lines = message.split("\\R");
        List<LabeledValue> values = new ArrayList<>();
        for (int index = 0; index < lines.length; index++) {
            String line = lines[index].trim();
            if (line.isBlank() || isSectionDivider(line)) {
                continue;
            }
            int colonIndex = line.indexOf(':');
            if (colonIndex <= 0) {
                continue;
            }
            String label = line.substring(0, colonIndex).trim();
            String value = line.substring(colonIndex + 1).trim();
            if (value.isBlank()) {
                value = nextPlainValue(lines, index + 1);
            }
            if (!value.isBlank()) {
                values.add(new LabeledValue(label, value));
            }
        }
        return List.copyOf(values);
    }

    private String nextPlainValue(String[] lines, int startIndex) {
        for (int index = startIndex; index < lines.length; index++) {
            String candidate = lines[index].trim();
            if (candidate.isBlank() || isSectionDivider(candidate)) {
                continue;
            }
            if (isStandaloneLabel(candidate)) {
                return "";
            }
            return candidate;
        }
        return "";
    }

    private boolean isSectionDivider(String value) {
        return value.matches("-{3,}") || value.matches("\\d+\\.\\s+[A-Z][A-Z\\s]+");
    }

    private boolean isStandaloneLabel(String value) {
        int colonIndex = value.indexOf(':');
        return colonIndex > 0 && value.substring(colonIndex + 1).trim().isBlank();
    }

    private boolean isEventNameLabel(String label) {
        String normalized = normalizeLabel(label);
        return normalized.equals("eventname") || normalized.equals("eventtitle");
    }

    private boolean isBudgetLabel(String label) {
        String normalized = normalizeLabel(label);
        return (normalized.contains("budget") && !normalized.contains("breakdown")
            && !normalized.contains("notes"))
            || normalized.equals("estimatedtotal");
    }

    private boolean isAttendanceLabel(String label) {
        return normalizeLabel(label).contains("attendance");
    }

    private boolean isInPersonAttendanceLabel(String label) {
        String normalized = normalizeLabel(label);
        return normalized.contains("inperson") || !normalized.contains("virtual");
    }

    private String normalizeLabel(String label) {
        return normalize(label).replaceAll("[^a-z]", "");
    }

    private String stripTrailingSectionDecoration(String value) {
        return value.replaceAll("\\s*-{2,}\\s*$", "").trim();
    }

    private record LabeledValue(String label, String value) {}
}
