package org.i19n.eventorch.modules.event.application.planning;

import org.i19n.eventorch.modules.event.planning.application.planning.AnswerSchemaValidator;
import org.i19n.eventorch.modules.event.planning.application.planning.PlanningIssueAnswerSchemaFactory;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import java.util.Map;

import static org.assertj.core.api.Assertions.assertThat;

class AnswerSchemaValidatorTest {

    private final PlanningIssueAnswerSchemaFactory factory = new PlanningIssueAnswerSchemaFactory();
    private final AnswerSchemaValidator validator = new AnswerSchemaValidator();

    @Test
    void acceptsFalseAsARequiredBooleanAnswer() throws Exception {
        String schema = JsonMapper.builder().build().writeValueAsString(
                factory.create("Is sponsor branding required?", null));

        assertThat(validator.validate(schema, Map.of("value", false))).isEmpty();
    }

    @Test
    void rejectsTextForABooleanAnswer() throws Exception {
        String schema = JsonMapper.builder().build().writeValueAsString(
                factory.create("Does registration require approval?", null));

        assertThat(validator.validate(schema, Map.of("value", "yes")))
                .containsExactly("'value' must be a boolean.");
    }

    @Test
    void validatesNumericRangeAndTextLengthConstraints() {
        String numberSchema = """
                {"field":{"key":"value","valueType":"NUMBER","required":true,
                "constraints":{"min":10,"max":20}}}
                """;
        String textSchema = """
                {"field":{"key":"value","valueType":"STRING","required":true,
                "constraints":{"minLength":5,"maxLength":10}}}
                """;

        assertThat(validator.validate(numberSchema, Map.of("value", 25)))
                .containsExactly("'value' must be at most 20.");
        assertThat(validator.validate(textSchema, Map.of("value", "no")))
                .containsExactly("'value' is shorter than the allowed minimum.");
    }
}
