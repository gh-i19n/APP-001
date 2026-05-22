package org.i19n.eventorch.modules.event.application.plan;

import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PlanAgentServiceTest {

    @Test
    @DisplayName("stops asking AI follow-up questions when required planning details are complete")
    void shouldStopQuestionLoopWhenRequiredDetailsAreComplete() {
        StubPlanningAgentGateway gateway = new StubPlanningAgentGateway(
            new PlanningAgentGateway.PlanningAgentInsight(
                "I still need the date, guest count, and theme.",
                "What date do you have in mind for the wedding?",
                List.of(),
                List.of("Your baseline services fit within the stated budget."),
                List.of(
                    "What is your estimated number of guests?",
                    "Do you have a specific theme or color scheme in mind?"
                )
            )
        );
        PlanAgentService service = new PlanAgentService(gateway);

        PlanAgentResponse firstResponse = service.continuePlanning(
            "Wedding, 250 guests, budget, happening june 1 2026, "
                + "i have a budget of 5million naira. what can i get",
            null
        );
        PlanAgentResponse response = service.continuePlanning(
            "lagos nigeria, ikorodu town hall venue, indoor wedding, decide every other thing",
            firstResponse.draft()
        );

        assertThat(response.readyForPlan()).isTrue();
        assertThat(response.nextQuestion()).isNull();
        assertThat(response.plannerQuestions()).isEmpty();
        assertThat(response.reply()).contains("enough to produce a first service plan");
        assertThat(response.budgetNotes()).containsExactly(
            "Your baseline services fit within the stated budget."
        );
        assertThat(response.draft().eventType()).isEqualTo(EventType.WEDDING);
        assertThat(response.draft().attendeeCount()).isEqualTo(250);
        assertThat(response.draft().planningBudget()).isEqualByComparingTo(BigDecimal.valueOf(5_000_000));
        assertThat(response.draft().eventDate()).isEqualTo(LocalDate.of(2026, 6, 1));
        assertThat(response.draft().location()).isEqualTo("lagos nigeria");
    }

    @Test
    @DisplayName("keeps wedding facts from natural Nigerian planning phrasing")
    void shouldKeepWeddingFactsFromNaturalPlanningPhrasing() {
        StubPlanningAgentGateway gateway = new StubPlanningAgentGateway(
            new PlanningAgentGateway.PlanningAgentInsight(
                "Do you have a specific theme or color scheme in mind?",
                "What is your preferred menu style?",
                List.of(
                    new PlanAgentRecommendation(
                        "Venue & Event Ground Readiness",
                        "Duplicate AI echo of baseline service.",
                        BigDecimal.valueOf(150000),
                        true,
                        "deepseek"
                    ),
                    new PlanAgentRecommendation(
                        "Wedding Cake",
                        "Optional upgrade from planner preference.",
                        BigDecimal.valueOf(250000),
                        false,
                        "deepseek"
                    )
                ),
                List.of("Baseline services fit inside the stated budget."),
                List.of("Do you need a wedding planner/coordinator on the day?")
            )
        );
        PlanAgentService service = new PlanAgentService(gateway);

        PlanAgentResponse response = service.continuePlanning(
            "Wedding, 250 guests, budget, it will happen june 1, "
                + "i have ony 5 million naira, we will be using ikorodu town hall",
            null
        );

        assertThat(response.readyForPlan()).isTrue();
        assertThat(response.missingFields()).isEmpty();
        assertThat(response.nextQuestion()).isNull();
        assertThat(response.plannerQuestions()).isEmpty();
        assertThat(response.draft().eventType()).isEqualTo(EventType.WEDDING);
        assertThat(response.draft().attendeeCount()).isEqualTo(250);
        assertThat(response.draft().planningBudget()).isEqualByComparingTo(BigDecimal.valueOf(5_000_000));
        assertThat(response.draft().eventDate()).isNotNull();
        assertThat(response.draft().location()).isEqualTo("ikorodu town hall");
        assertThat(response.recommendedServices())
            .filteredOn(recommendation -> recommendation.name().equals("Venue & Event Ground Readiness"))
            .hasSize(1);
        assertThat(response.recommendedServices())
            .anySatisfy(recommendation -> assertThat(recommendation.name()).isEqualTo("Wedding Cake"));
    }

    private record StubPlanningAgentGateway(
        PlanningAgentGateway.PlanningAgentInsight insight
    ) implements PlanningAgentGateway {

        @Override
        public String providerName() {
            return "test-ai";
        }

        @Override
        public boolean available() {
            return true;
        }

        @Override
        public PlanningAgentInsight advise(PlanningAgentPrompt prompt) {
            return insight;
        }
    }
}
