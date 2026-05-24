package org.i19n.eventorch.modules.event.infrastructure;

import org.i19n.eventorch.modules.event.application.plan.enums.PlanAgentIntent;
import org.i19n.eventorch.modules.event.application.plan.enums.PlanComplexity;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentInterpretation;
import org.i19n.eventorch.modules.event.application.plan.port.PlanningAgentGateway.PlanningAgentInsight;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;

import static org.assertj.core.api.Assertions.assertThat;

class DeepSeekPlanningAgentGatewayTest {

    private final DeepSeekPlanningAgentGateway gateway = new DeepSeekPlanningAgentGateway();

    @Test
    void shouldIgnoreBlankScalarBudgetNotesFromAiResponse() throws Exception {
        String content = """
            {
                "reply": "I can help shape that launch.",
                "nextQuestion": "What date are you targeting?",
                "suggestedServices": [
                    {
                        "name": "Venue",
                        "reason": "A launch needs a controlled guest environment.",
                        "estimatedBudget": 2500000,
                        "required": true,
                        "source": "ai"
                    }
                ],
                "budgetNotes": "",
                "plannerQuestions": ["Do you need media coverage?"]
            }
            """;

        PlanningAgentInsight insight = gateway.parseInsightContent(content);

        assertThat(insight.reply()).isEqualTo("I can help shape that launch.");
        assertThat(insight.nextQuestion()).isEqualTo("What date are you targeting?");
        assertThat(insight.budgetNotes()).isEmpty();
        assertThat(insight.plannerQuestions()).containsExactly("Do you need media coverage?");
        assertThat(insight.suggestedServices()).hasSize(1);
        assertThat(insight.suggestedServices().getFirst().name()).isEqualTo("Venue");
        assertThat(insight.suggestedServices().getFirst().estimatedBudget())
            .isEqualByComparingTo(BigDecimal.valueOf(2500000));
    }

    @Test
    void shouldNormalizeScalarListFieldsWhenAiReturnsSingleTextValue() throws Exception {
        String content = """
            {
                "reply": "Budget looks tight.",
                "nextQuestion": "",
                "suggestedServices": "",
                "budgetNotes": "Prioritize venue and production before extras.",
                "plannerQuestions": "Confirm whether catering is included."
            }
            """;

        PlanningAgentInsight insight = gateway.parseInsightContent(content);

        assertThat(insight.nextQuestion()).isNull();
        assertThat(insight.suggestedServices()).isEmpty();
        assertThat(insight.budgetNotes())
            .containsExactly("Prioritize venue and production before extras.");
        assertThat(insight.plannerQuestions())
            .containsExactly("Confirm whether catering is included.");
    }

    @Test
    void shouldParseStructuredInterpretationContent() throws Exception {
        String content = """
            {
                "intent": "UPDATE_DRAFT",
                "extractedFields": {
                    "eventType": "TRAINING_BOOTCAMP",
                    "location": "Abuja",
                    "attendeeCount": 40,
                    "planningBudget": 800000,
                    "eventDate": "2026-07-20",
                    "complexity": "STANDARD",
                    "customServices": ["Projector rental"]
                },
                "confidence": {
                    "eventType": 0.91,
                    "location": 0.88,
                    "attendeeCount": 0.97,
                    "planningBudget": 0.94,
                    "eventDate": 0.82,
                    "complexity": 0.7
                },
                "ambiguities": ["Confirm whether participants include facilitators."],
                "suggestedNextAction": "ASK_MISSING_FIELD"
            }
            """;

        PlanAgentInterpretation interpretation = gateway.parseInterpretationContent(content);

        assertThat(interpretation.intent()).isEqualTo(PlanAgentIntent.UPDATE_DRAFT);
        assertThat(interpretation.extractedFields().eventType()).isEqualTo(EventType.TRAINING_BOOTCAMP);
        assertThat(interpretation.extractedFields().location()).isEqualTo("Abuja");
        assertThat(interpretation.extractedFields().attendeeCount()).isEqualTo(40);
        assertThat(interpretation.extractedFields().planningBudget())
            .isEqualByComparingTo(BigDecimal.valueOf(800000));
        assertThat(interpretation.extractedFields().eventDate().toString()).isEqualTo("2026-07-20");
        assertThat(interpretation.extractedFields().complexity()).isEqualTo(PlanComplexity.STANDARD);
        assertThat(interpretation.extractedFields().customServices()).containsExactly("Projector rental");
        assertThat(interpretation.confidence().attendeeCount()).isEqualTo(0.97);
        assertThat(interpretation.ambiguities())
            .containsExactly("Confirm whether participants include facilitators.");
        assertThat(interpretation.suggestedNextAction()).isEqualTo("ASK_MISSING_FIELD");
    }
}
