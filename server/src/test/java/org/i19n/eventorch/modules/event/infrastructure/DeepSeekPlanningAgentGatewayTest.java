package org.i19n.eventorch.modules.event.infrastructure;

import org.i19n.eventorch.modules.event.application.plan.PlanningAgentGateway.PlanningAgentInsight;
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
}
