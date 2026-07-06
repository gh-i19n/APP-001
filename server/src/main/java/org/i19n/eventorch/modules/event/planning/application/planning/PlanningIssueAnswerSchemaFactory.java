package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.extern.slf4j.Slf4j;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.i19n.eventorch.modules.event.planning.domain.planning.ResolutionMode;
import org.springframework.stereotype.Component;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.regex.Pattern;

@Component
@Slf4j
public class PlanningIssueAnswerSchemaFactory {

    private static final Pattern BOOLEAN_QUESTION = Pattern.compile(
        "^(is|are|am|was|were|do|does|did|can|could|should|would|will|has|have|had|must|may)\\b"
    );

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    public PlanningIssueAnswerSchema create(String question, String expectedAnswerType) {
        return create(question, expectedAnswerType, null);
    }

    public PlanningIssueAnswerSchema create(
        String question,
        String expectedAnswerType,
        ResolutionMode resolutionMode
    ) {
        String normalizedQuestion = normalize(question);
        PlanningIssueAnswerSchema.ValueType valueType =
            classify(normalizedQuestion, expectedAnswerType, resolutionMode);

        List<PlanningIssueAnswerSchema.Option> options = optionsFor(valueType, question, resolutionMode);

        return new PlanningIssueAnswerSchema(
            1,
            new PlanningIssueAnswerSchema.Field(
                "value",
                question,
                valueType,
                controlFor(valueType),
                true,
                placeholderFor(valueType),
                options,
                constraintsFor(valueType)
            )
        );
    }

    public boolean applyTo(PlanningIssue issue) {
        return applyTo(
            issue,
            issue.getAnswerSchemaJson() == null
                || issue.getAnswerSchemaJson().isBlank()
                || isCanonical(issue.getAnswerSchemaJson())
        );
    }

    private boolean applyTo(PlanningIssue issue, boolean trustExpectedAnswerType) {
        String expectedAnswerType = trustExpectedAnswerType ? issue.getExpectedAnswerType() : null;
        ResolutionMode resolutionMode = issue.getResolutionMode();
        PlanningIssueAnswerSchema schema = create(issue.getQuestion(), expectedAnswerType, resolutionMode);
        String schemaJson = writeJson(schema);
        expectedAnswerType = schema.field().valueType().name();
        boolean changed = !schemaJson.equals(issue.getAnswerSchemaJson())
            || !expectedAnswerType.equals(issue.getExpectedAnswerType());
        if (changed) {
            issue.setAnswerSchemaJson(schemaJson);
            issue.setExpectedAnswerType(expectedAnswerType);
        }
        return changed;
    }

    private boolean isCanonical(String schemaJson) {
        if (schemaJson == null || schemaJson.isBlank()) return false;
        try {
            var root = objectMapper.readTree(schemaJson);
            return root.has("version") && root.has("field") && root.get("field").isObject();
        } catch (Exception exception) {
            return false;
        }
    }

    private PlanningIssueAnswerSchema.ValueType classify(
        String question,
        String expectedAnswerType
    ) {
        return classify(question, expectedAnswerType, null);
    }

    private PlanningIssueAnswerSchema.ValueType classify(
        String question,
        String expectedAnswerType,
        ResolutionMode resolutionMode
    ) {
        PlanningIssueAnswerSchema.ValueType explicit = explicitType(expectedAnswerType);
        if (explicit != null) return explicit;

        if (resolutionMode != null) {
            return switch (resolutionMode) {
                case SINGLE_SELECT -> PlanningIssueAnswerSchema.ValueType.SINGLE_SELECT;
                case MULTI_SELECT -> PlanningIssueAnswerSchema.ValueType.MULTI_SELECT;
                case BOOLEAN -> PlanningIssueAnswerSchema.ValueType.BOOLEAN;
                case NUMBER -> PlanningIssueAnswerSchema.ValueType.INTEGER;
                case MONEY -> PlanningIssueAnswerSchema.ValueType.MONEY;
                case DATE, DATE_RANGE -> PlanningIssueAnswerSchema.ValueType.DATE;
                case EMAIL -> PlanningIssueAnswerSchema.ValueType.EMAIL;
                case PHONE -> PlanningIssueAnswerSchema.ValueType.PHONE;
                case URL -> PlanningIssueAnswerSchema.ValueType.URL;
                case TEXT -> PlanningIssueAnswerSchema.ValueType.TEXT;
            };
        }

        if (containsAny(question, "which of the following", "select one", "choose one",
            "pick one", "which option")) {
            return PlanningIssueAnswerSchema.ValueType.SINGLE_SELECT;
        }
        if (containsAny(question, "select all", "choose all", "which of these",
            "select multiple", "check all")) {
            return PlanningIssueAnswerSchema.ValueType.MULTI_SELECT;
        }

        if (BOOLEAN_QUESTION.matcher(question).find()
            || endsWithAny(question, " required", " needed", " applicable", " approved",
                " confirmed", " available", " included")) {
            return PlanningIssueAnswerSchema.ValueType.BOOLEAN;
        }
        if (containsAny(question, "budget", "cost", "amount", "funding", "price", "fee")) {
            return PlanningIssueAnswerSchema.ValueType.MONEY;
        }
        if (containsAny(question, "how many", "attendee", "attendance", "guest count",
            "capacity", "quantity", "number of")) {
            return PlanningIssueAnswerSchema.ValueType.INTEGER;
        }
        if (containsAny(question, "what date", "which date", "event date", "deadline",
            "due date", "start date", "end date", "when will", "when is", "when does",
            "when do", "when should", "when can", "when would", "date of", "on what day",
            "which day", "what day", "timeframe", "timeline", "schedule",
            "target date", "planned date") || containsWord(question, "date")) {
            return PlanningIssueAnswerSchema.ValueType.DATE;
        }
        if (containsAny(question, "email", "e-mail")) {
            return PlanningIssueAnswerSchema.ValueType.EMAIL;
        }
        if (containsAny(question, "phone", "telephone", "mobile number")) {
            return PlanningIssueAnswerSchema.ValueType.PHONE;
        }
        if (containsAny(question, "website", "url", "web link")) {
            return PlanningIssueAnswerSchema.ValueType.URL;
        }
        if (containsAny(question, "strategy", "describe", "details", "requirements",
            "objectives", "approach", "plan for", "rationale", "expectations",
            "considerations", "scope")) {
            return PlanningIssueAnswerSchema.ValueType.LONG_TEXT;
        }
        return PlanningIssueAnswerSchema.ValueType.TEXT;
    }

    private PlanningIssueAnswerSchema.ValueType explicitType(String expectedAnswerType) {
        if (expectedAnswerType == null || expectedAnswerType.isBlank()
            || "FREE_TEXT_CONFIRMATION".equalsIgnoreCase(expectedAnswerType)) {
            return null;
        }
        String value = expectedAnswerType.trim().toUpperCase(Locale.ROOT);
        return switch (value) {
            case "BOOLEAN", "YES_NO", "CONFIRMATION" -> PlanningIssueAnswerSchema.ValueType.BOOLEAN;
            case "INTEGER", "NUMBER", "COUNT" -> PlanningIssueAnswerSchema.ValueType.INTEGER;
            case "MONEY", "CURRENCY", "BUDGET" -> PlanningIssueAnswerSchema.ValueType.MONEY;
            case "DATE" -> PlanningIssueAnswerSchema.ValueType.DATE;
            case "EMAIL" -> PlanningIssueAnswerSchema.ValueType.EMAIL;
            case "PHONE", "PHONE_NUMBER" -> PlanningIssueAnswerSchema.ValueType.PHONE;
            case "URL" -> PlanningIssueAnswerSchema.ValueType.URL;
            case "TEXT", "SHORT_TEXT" -> PlanningIssueAnswerSchema.ValueType.TEXT;
            case "LONG_TEXT", "FREE_TEXT" -> PlanningIssueAnswerSchema.ValueType.LONG_TEXT;
            case "SINGLE_SELECT" -> PlanningIssueAnswerSchema.ValueType.SINGLE_SELECT;
            case "MULTI_SELECT" -> PlanningIssueAnswerSchema.ValueType.MULTI_SELECT;
            default -> null;
        };
    }

    private PlanningIssueAnswerSchema.Control controlFor(
        PlanningIssueAnswerSchema.ValueType valueType
    ) {
        return switch (valueType) {
            case BOOLEAN -> PlanningIssueAnswerSchema.Control.RADIO_GROUP;
            case SINGLE_SELECT -> PlanningIssueAnswerSchema.Control.SELECT;
            case MULTI_SELECT -> PlanningIssueAnswerSchema.Control.MULTI_SELECT;
            case INTEGER -> PlanningIssueAnswerSchema.Control.NUMBER_INPUT;
            case MONEY -> PlanningIssueAnswerSchema.Control.CURRENCY_INPUT;
            case DATE -> PlanningIssueAnswerSchema.Control.DATE_INPUT;
            case EMAIL -> PlanningIssueAnswerSchema.Control.EMAIL_INPUT;
            case PHONE -> PlanningIssueAnswerSchema.Control.PHONE_INPUT;
            case URL -> PlanningIssueAnswerSchema.Control.URL_INPUT;
            case TEXT -> PlanningIssueAnswerSchema.Control.TEXT_INPUT;
            case LONG_TEXT -> PlanningIssueAnswerSchema.Control.TEXTAREA;
        };
    }

    private String placeholderFor(PlanningIssueAnswerSchema.ValueType valueType) {
        return switch (valueType) {
            case INTEGER -> "Enter a whole number";
            case MONEY -> "Enter amount";
            case DATE -> "Select date";
            case EMAIL -> "Enter email address";
            case PHONE -> "Enter phone number";
            case URL -> "Enter URL";
            case TEXT -> "Enter answer";
            case LONG_TEXT -> "Enter details";
            case SINGLE_SELECT -> "Select an option";
            case MULTI_SELECT -> "Select options";
            case BOOLEAN -> "";
        };
    }

    private List<PlanningIssueAnswerSchema.Option> optionsFor(
        PlanningIssueAnswerSchema.ValueType valueType
    ) {
        return optionsFor(valueType, null, null);
    }

    private List<PlanningIssueAnswerSchema.Option> optionsFor(
        PlanningIssueAnswerSchema.ValueType valueType,
        String question,
        ResolutionMode resolutionMode
    ) {
        if (valueType == PlanningIssueAnswerSchema.ValueType.BOOLEAN) {
            return List.of(
                new PlanningIssueAnswerSchema.Option(true, "Yes"),
                new PlanningIssueAnswerSchema.Option(false, "No")
            );
        }
        if (valueType == PlanningIssueAnswerSchema.ValueType.SINGLE_SELECT
            || valueType == PlanningIssueAnswerSchema.ValueType.MULTI_SELECT) {
            return generateContextualOptions(question);
        }
        return List.of();
    }

    private List<PlanningIssueAnswerSchema.Option> generateContextualOptions(String question) {
        if (question == null) return List.of();
        List<PlanningIssueAnswerSchema.Option> options = new ArrayList<>();

        if (containsAny(question, "venue type", "venue category", "type of venue",
            "kind of venue")) {
            options.add(new PlanningIssueAnswerSchema.Option("conference_center", "Conference Center"));
            options.add(new PlanningIssueAnswerSchema.Option("hotel", "Hotel"));
            options.add(new PlanningIssueAnswerSchema.Option("outdoor", "Outdoor Venue"));
            options.add(new PlanningIssueAnswerSchema.Option("stadium", "Stadium/Arena"));
            options.add(new PlanningIssueAnswerSchema.Option("office", "Office/Campus"));
            options.add(new PlanningIssueAnswerSchema.Option("virtual", "Virtual/Hybrid"));
        } else if (containsAny(question, "catering", "food", "meal", "dining")) {
            options.add(new PlanningIssueAnswerSchema.Option("buffet", "Buffet"));
            options.add(new PlanningIssueAnswerSchema.Option("plated", "Plated Dinner"));
            options.add(new PlanningIssueAnswerSchema.Option("cocktail", "Cocktail Reception"));
            options.add(new PlanningIssueAnswerSchema.Option("family_style", "Family Style"));
            options.add(new PlanningIssueAnswerSchema.Option("boxed", "Boxed/Pre-packaged"));
        } else if (containsAny(question, "format", "setup", "layout", "style")) {
            options.add(new PlanningIssueAnswerSchema.Option("theatre", "Theatre Style"));
            options.add(new PlanningIssueAnswerSchema.Option("classroom", "Classroom Style"));
            options.add(new PlanningIssueAnswerSchema.Option("banquet", "Banquet/Rounds"));
            options.add(new PlanningIssueAnswerSchema.Option("reception", "Reception/Cocktail"));
            options.add(new PlanningIssueAnswerSchema.Option("boardroom", "Boardroom"));
            options.add(new PlanningIssueAnswerSchema.Option("u_shape", "U-Shape"));
        }

        return options;
    }

    private Map<String, Object> constraintsFor(
        PlanningIssueAnswerSchema.ValueType valueType
    ) {
        if (valueType == PlanningIssueAnswerSchema.ValueType.INTEGER
            || valueType == PlanningIssueAnswerSchema.ValueType.MONEY) {
            return Map.of("minimum", 0);
        }
        return Map.of();
    }

    private boolean containsAny(String value, String... candidates) {
        for (String candidate : candidates) {
            if (value.contains(candidate)) return true;
        }
        return false;
    }

    private boolean containsWord(String value, String word) {
        int index = value.indexOf(word);
        if (index == -1) return false;
        boolean leftBoundary = index == 0 || !Character.isLetter(value.charAt(index - 1));
        int after = index + word.length();
        boolean rightBoundary = after >= value.length() || !Character.isLetter(value.charAt(after));
        return leftBoundary && rightBoundary;
    }

    private boolean endsWithAny(String value, String... candidates) {
        String withoutQuestionMark = value.endsWith("?")
            ? value.substring(0, value.length() - 1).stripTrailing()
            : value;
        for (String candidate : candidates) {
            if (withoutQuestionMark.endsWith(candidate)) return true;
        }
        return false;
    }

    private String normalize(String value) {
        return value == null ? "" : value.strip().toLowerCase(Locale.ROOT);
    }

    private String writeJson(PlanningIssueAnswerSchema schema) {
        try {
            return objectMapper.writeValueAsString(schema);
        } catch (Exception exception) {
            log.error("Unable to serialize planning issue answer schema.", exception);
            throw new IllegalStateException("Unable to build planning issue answer schema.", exception);
        }
    }
}
