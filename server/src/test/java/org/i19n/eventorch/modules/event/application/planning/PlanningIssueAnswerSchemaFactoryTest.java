package org.i19n.eventorch.modules.event.application.planning;

import org.i19n.eventorch.modules.event.planning.application.planning.PlanningIssueAnswerSchema;
import org.i19n.eventorch.modules.event.planning.application.planning.PlanningIssueAnswerSchemaFactory;
import org.i19n.eventorch.modules.event.planning.domain.planning.PlanningIssue;
import org.junit.jupiter.api.Test;
import tools.jackson.databind.json.JsonMapper;

import static org.assertj.core.api.Assertions.assertThat;

class PlanningIssueAnswerSchemaFactoryTest {

    private final PlanningIssueAnswerSchemaFactory factory = new PlanningIssueAnswerSchemaFactory();

    @Test
    void classifiesYesNoQuestionsAsBooleanRadioGroups() {
        assertBoolean("Is sponsor branding required?");
        assertBoolean("Is there a waitlist for registration?");
        assertBoolean("Does registration require approval?");
        assertBoolean("Is digital signage required?");
    }

    @Test
    void classifiesStructuredQuestionShapesDeterministically() {
        assertThat(factory.create("How many attendees are expected?", null).field().valueType())
                .isEqualTo(PlanningIssueAnswerSchema.ValueType.INTEGER);
        assertThat(factory.create("What is the approved event budget?", null).field().valueType())
                .isEqualTo(PlanningIssueAnswerSchema.ValueType.MONEY);
        assertThat(factory.create("When is the registration deadline?", null).field().valueType())
                .isEqualTo(PlanningIssueAnswerSchema.ValueType.DATE);
        assertThat(factory.create("What is the internal communication strategy?", null).field().valueType())
                .isEqualTo(PlanningIssueAnswerSchema.ValueType.LONG_TEXT);
    }

    @Test
    void replacesAnAbandonedGenericSchemaInsteadOfTrustingItsLongTextHint() throws Exception {
        PlanningIssue issue = new PlanningIssue();
        issue.setQuestion("Is sponsor branding required?");
        issue.setExpectedAnswerType("LONG_TEXT");
        issue.setAnswerSchemaJson("""
                {"version":1,"fields":[{"key":"details","component":"TEXTAREA"}]}
                """);

        assertThat(factory.applyTo(issue)).isTrue();

        var root = JsonMapper.builder().build().readTree(issue.getAnswerSchemaJson());
        assertThat(root.get("field").get("valueType").asString()).isEqualTo("BOOLEAN");
        assertThat(issue.getExpectedAnswerType()).isEqualTo("BOOLEAN");
    }

    private void assertBoolean(String question) {
        PlanningIssueAnswerSchema schema = factory.create(question, null);
        assertThat(schema.field().valueType()).isEqualTo(PlanningIssueAnswerSchema.ValueType.BOOLEAN);
        assertThat(schema.field().control()).isEqualTo(PlanningIssueAnswerSchema.Control.RADIO_GROUP);
        assertThat(schema.field().options()).extracting(PlanningIssueAnswerSchema.Option::label)
                .containsExactly("Yes", "No");
    }
}
