package org.i19n.eventorch.modules.event.application.planning;

import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;
import tools.jackson.databind.JsonNode;
import tools.jackson.databind.ObjectMapper;
import tools.jackson.databind.json.JsonMapper;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;

@Component
@Slf4j
public class AnswerSchemaValidator {

    private final ObjectMapper objectMapper = JsonMapper.builder().build();

    public List<String> validate(String answerSchemaJson, Map<String, Object> answer) {
        List<String> errors = new ArrayList<>();
        if (answerSchemaJson == null || answerSchemaJson.isBlank()) return errors;

        try {
            JsonNode schema = objectMapper.readTree(answerSchemaJson);
            JsonNode required = schema.get("required");
            JsonNode fields = schema.get("fields");

            if (fields == null || !fields.isArray()) return errors;

            for (JsonNode field : fields) {
                String key = field.get("key").asText();
                String type = field.get("type").asText();
                boolean isRequired = containsString(required, key);

                Object value = answer.get(key);
                boolean hasValue = value != null && !(value instanceof String s && s.isBlank());

                if (isRequired && !hasValue) {
                    errors.add("'" + key + "' is required.");
                    continue;
                }
                if (!hasValue) continue;

                switch (type) {
                    case "boolean" -> {
                        if (!(value instanceof Boolean))
                            errors.add("'" + key + "' must be a boolean.");
                    }
                    case "number", "currency" -> {
                        if (!(value instanceof Number))
                            errors.add("'" + key + "' must be a number.");
                    }
                    case "select" -> {
                        JsonNode options = field.get("options");
                        if (options != null && options.isArray() && !containsText(options, value.toString()))
                            errors.add("'" + key + "' has an invalid option: " + value);
                    }
                    case "multi_select" -> {
                        if (!(value instanceof List<?> list)) {
                            errors.add("'" + key + "' must be a list.");
                        } else {
                            JsonNode options = field.get("options");
                            if (options != null && options.isArray()) {
                                for (Object item : list) {
                                    if (!containsText(options, item.toString()))
                                        errors.add("'" + key + "' has an invalid option: " + item);
                                }
                            }
                        }
                    }
                    default -> { /* text, text_area, date free-form */ }
                }

                checkConditionalRequired(fields, field, answer, errors);
            }
        } catch (Exception e) {
            log.warn("Answer schema validation error: {}", e.getMessage());
            errors.add("Internal schema validation error.");
        }
        return errors;
    }

    private void checkConditionalRequired(JsonNode fields, JsonNode field, Map<String, Object> answer, List<String> errors) {
        JsonNode visibleWhen = field.get("visibleWhen");
        if (visibleWhen == null || visibleWhen.isNull()) return;
        var props = visibleWhen.properties();
        for (var prop : props) {
            String conditionKey = prop.getKey();
            Object conditionValue = answer.get(conditionKey);
            JsonNode expected = prop.getValue();
            if (conditionValue != null && conditionValue.equals(expected.asBoolean())) {
                String key = field.get("key").asText();
                Object value = answer.get(key);
                if (value == null || (value instanceof String s && s.isBlank())) {
                    errors.add("'" + key + "' is required when '" + conditionKey + "' is " + expected.asBoolean());
                }
            }
        }
    }

    private boolean containsString(JsonNode arr, String value) {
        if (arr == null || !arr.isArray()) return false;
        for (JsonNode n : arr) {
            if (n.asText().equals(value)) return true;
        }
        return false;
    }

    private boolean containsText(JsonNode arr, String value) {
        if (arr == null || !arr.isArray()) return false;
        for (JsonNode n : arr) {
            if (n.asText().equalsIgnoreCase(value)) return true;
        }
        return false;
    }
}
