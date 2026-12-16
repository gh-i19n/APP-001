package org.i19n.eventorch.modules.event.planning.application.planning;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.math.BigDecimal;
import java.time.Instant;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.regex.Pattern;

@Component
@Slf4j
public class AnswerSchemaValidator {

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    public List<String> validate(String answerSchemaJson, Map<String, Object> answer) {
        List<String> errors = new ArrayList<>();
        if (answerSchemaJson == null || answerSchemaJson.isBlank())
            return errors;

        try {
            JsonNode field = objectMapper.readTree(answerSchemaJson).get("field");
            if (field == null || !field.isObject()) {
                errors.add("Answer schema is invalid.");
                return errors;
            }

            JsonNode keyNode = field.get("key");
            String key = keyNode != null ? keyNode.asString("value") : "value";
            JsonNode valueTypeNode = field.get("valueType");
            String valueType = valueTypeNode != null ? valueTypeNode.asString("TEXT") : "TEXT";
            JsonNode requiredNode = field.get("required");
            boolean required = requiredNode != null && requiredNode.asBoolean();
            Object value = answer.get(key);
            boolean hasValue = value != null && !(value instanceof String string && string.isBlank());
            String stringValue = value == null ? null : value.toString();

            if (required && !hasValue) {
                errors.add("'" + key + "' is required.");
                return errors;
            }
            if (!hasValue)
                return errors;

            switch (valueType) {
                case "BOOLEAN" -> {
                    if (!(value instanceof Boolean))
                        errors.add("'" + key + "' must be a boolean.");
                }
                case "SINGLE_SELECT" -> {
                    if (!(value instanceof String))
                        errors.add("'" + key + "' must be a string option value.");
                }
                case "MULTI_SELECT" -> {
                    if (!(value instanceof List<?>))
                        errors.add("'" + key + "' must be an array of option values.");
                }
                case "INTEGER" -> validateInteger(key, value, field, errors);
                case "NUMBER", "MONEY" -> validateNumber(key, value, field, errors);
                case "DATE" -> {
                    validateDate(key, value, errors);
                    validateTextConstraints(key, stringValue, field, errors);
                }
                case "EMAIL" -> {
                    if (stringValue == null || !stringValue.matches("^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$")) {
                        errors.add("'" + key + "' must be a valid email address.");
                    }
                    validateTextConstraints(key, stringValue, field, errors);
                }
                case "URL" -> {
                    if (stringValue == null || !stringValue.matches("^https?://.+")) {
                        errors.add("'" + key + "' must be a valid HTTP(S) URL.");
                    }
                    validateTextConstraints(key, stringValue, field, errors);
                }
                default -> validateTextConstraints(key, stringValue, field, errors);
            }
        } catch (Exception e) {
            log.warn("Answer schema validation failed ({}).", e.getClass().getSimpleName());
            errors.add("Internal schema validation error.");
        }
        return errors;
    }

    private void validateInteger(String key, Object value, JsonNode field, List<String> errors) {
        try {
            BigDecimal number = decimal(value);
            if (number.stripTrailingZeros().scale() > 0) {
                errors.add("'" + key + "' must be a whole number.");
                return;
            }
            checkNumericConstraints(field, key, number, errors);
        } catch (NumberFormatException exception) {
            errors.add("'" + key + "' must be a whole number.");
        }
    }

    private void validateNumber(String key, Object value, JsonNode field, List<String> errors) {
        try {
            checkNumericConstraints(field, key, decimal(value), errors);
        } catch (NumberFormatException exception) {
            errors.add("'" + key + "' must be a number.");
        }
    }

    private BigDecimal decimal(Object value) {
        if (value instanceof Number number)
            return new BigDecimal(number.toString());
        return new BigDecimal(value.toString().trim());
    }

    private void checkNumericConstraints(
            JsonNode field,
            String key,
            BigDecimal actual,
            List<String> errors) {
        JsonNode constraints = field.get("constraints");
        if (constraints == null || !constraints.isObject())
            return;
        try {
            JsonNode minimumNode = constraints.has("min")
                    ? constraints.get("min")
                    : constraints.get("minimum");
            if (minimumNode != null) {
                BigDecimal minimum = new BigDecimal(minimumNode.asString());
                if (actual.compareTo(minimum) < 0) {
                    errors.add("'" + key + "' must be at least " + minimum + ".");
                }
            }
            JsonNode maximumNode = constraints.has("max")
                    ? constraints.get("max")
                    : constraints.get("maximum");
            if (maximumNode != null) {
                BigDecimal maximum = new BigDecimal(maximumNode.asString());
                if (actual.compareTo(maximum) > 0) {
                    errors.add("'" + key + "' must be at most " + maximum + ".");
                }
            }
        } catch (Exception exception) {
            errors.add("'" + key + "' has an invalid numeric constraint.");
        }
    }

    private static final java.util.regex.Pattern ISO_DATE_IN_TEXT = java.util.regex.Pattern
            .compile("\\d{4}-\\d{2}-\\d{2}");

    /**
     * A date answer may be a single ISO date or a whole range (a brief's
     * dates arrive as e.g. ["2027-09-15", "2027-09-17"]); the range-aware
     * resolution handlers apply both bounds, so validation accepts any value
     * containing at least one parseable ISO date.
     */
    private void validateDate(String key, Object value, List<String> errors) {
        String date = value.toString();
        try {
            Instant.parse(date);
            return;
        } catch (Exception ignored) {
            // fall through to date parsing
        }
        java.util.regex.Matcher matcher = ISO_DATE_IN_TEXT.matcher(date);
        while (matcher.find()) {
            try {
                LocalDate.parse(matcher.group());
                return;
            } catch (Exception ignored) {
                // keep scanning for a valid date
            }
        }
        errors.add("'" + key + "' must be a valid ISO date or date range.");
    }

    private void validateTextConstraints(
            String key,
            String value,
            JsonNode field,
            List<String> errors) {
        JsonNode constraints = field.get("constraints");
        if (constraints == null || !constraints.isObject())
            return;
        if (constraints.has("minLength") && value.length() < constraints.get("minLength").asInt()) {
            errors.add("'" + key + "' is shorter than the allowed minimum.");
        }
        if (constraints.has("maxLength") && value.length() > constraints.get("maxLength").asInt()) {
            errors.add("'" + key + "' exceeds the allowed maximum length.");
        }
        if (constraints.has("pattern")) {
            try {
                if (!Pattern.compile(constraints.get("pattern").asString()).matcher(value).find()) {
                    errors.add("'" + key + "' does not match the required format.");
                }
            } catch (Exception exception) {
                errors.add("'" + key + "' has an invalid pattern constraint.");
            }
        }
    }

}
