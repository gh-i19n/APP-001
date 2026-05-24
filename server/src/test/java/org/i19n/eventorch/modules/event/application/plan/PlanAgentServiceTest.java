package org.i19n.eventorch.modules.event.application.plan;

import org.i19n.eventorch.modules.event.application.plan.enums.PlanAgentIntent;
import org.i19n.eventorch.modules.event.application.plan.enums.PlanComplexity;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentDraft;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentExtractedFields;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentFieldConfidence;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentInterpretation;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentRecommendation;
import org.i19n.eventorch.modules.event.application.plan.model.PlanAgentResponse;
import org.i19n.eventorch.modules.event.application.plan.port.PlanningAgentGateway;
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
        PlanAgentService service = serviceWith(gateway);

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
        PlanAgentService service = serviceWith(gateway);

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

    @Test
    @DisplayName("extracts labeled brief fields without event-specific regex guesses")
    void shouldExtractLabeledBriefFieldsDeterministically() {
        StubPlanningAgentGateway gateway = new StubPlanningAgentGateway(
            new PlanningAgentGateway.PlanningAgentInsight(null, null, List.of(), List.of(), List.of())
        );
        PlanAgentService service = serviceWith(gateway);

        String brief = """
            EVENT NAME:
            Eventorch: From Event Idea to Coordinated Execution

            EVENT TYPE:
            Technology Product Launch / SaaS Product Showcase

            Recommended Budget Range:
            \u00a318,000 \u2013 \u00a325,000

            Estimated In-Person Attendance:
            100 \u2013 150 guests

            Estimated Virtual Attendance:
            200 \u2013 500 viewers
            """;

        PlanAgentResponse response = service.continuePlanning(brief, null);

        assertThat(response.draft().eventName())
            .isEqualTo("Eventorch: From Event Idea to Coordinated Execution");
        assertThat(response.draft().eventType()).isEqualTo(EventType.PRODUCT_LAUNCH);
        assertThat(response.draft().attendeeCount()).isEqualTo(150);
        assertThat(response.draft().planningBudget()).isEqualByComparingTo(BigDecimal.valueOf(25_000));
        assertThat(response.missingFields()).containsExactly("location");
    }

    @Test
    @DisplayName("keeps birthday party facts when optional style answer follows")
    void shouldKeepBirthdayPartyFactsWhenOptionalStyleAnswerFollows() {
        StubPlanningAgentGateway gateway = new StubPlanningAgentGateway(
            new PlanningAgentGateway.PlanningAgentInsight(
                "What type of birthday party are you envisioning?",
                "Do you have a specific theme or color scheme in mind?",
                List.of(),
                List.of("Your budget of 20 million naira is generous."),
                List.of(
                    "What type of birthday party are you envisioning?",
                    "Do you have a specific theme or color scheme in mind?"
                )
            )
        );
        PlanAgentService service = serviceWith(gateway);

        PlanAgentResponse greetingResponse = service.continuePlanning("sup, hello", null);
        PlanAgentResponse birthdayResponse = service.continuePlanning(
            "its a birtday party, with 100 guest and a budget of 20million naira",
            greetingResponse.draft()
        );
        PlanAgentResponse response = service.continuePlanning(
            "casual gathering",
            birthdayResponse.draft()
        );

        assertThat(response.readyForPlan()).isFalse();
        assertThat(response.missingFields()).containsExactly("location");
        assertThat(response.nextQuestion()).isEqualTo("Where will the event take place?");
        assertThat(response.plannerQuestions()).isEmpty();
        assertThat(response.draft().eventType()).isEqualTo(EventType.OTHER);
        assertThat(response.draft().attendeeCount()).isEqualTo(100);
        assertThat(response.draft().planningBudget()).isEqualByComparingTo(BigDecimal.valueOf(20_000_000));
        assertThat(response.draft().location()).isNull();
        assertThat(response.reply()).contains("100 attendees");
        assertThat(response.reply()).contains("the location");
        assertThat(response.budgetNotes()).containsExactly(
            "Your budget of 20 million naira is generous."
        );
        assertThat(response.recommendedServices()).isNotEmpty();
    }

    @Test
    @DisplayName("extracts approximate participant counts from school-wide phrasing")
    void shouldExtractApproximateParticipantCountsFromSchoolWidePhrasing() {
        StubPlanningAgentGateway gateway = new StubPlanningAgentGateway(
            new PlanningAgentGateway.PlanningAgentInsight(
                "How many attendees should we plan for?",
                "How many attendees should we plan for?",
                List.of(),
                List.of("Budget will heavily depend on catering and entertainment choices."),
                List.of("How many attendees should we plan for?")
            )
        );
        PlanAgentService service = serviceWith(gateway);

        PlanAgentResponse eventResponse = service.continuePlanning(
            "i need to plan a school end of year party",
            null
        );
        PlanAgentResponse response = service.continuePlanning(
            "the entire school, thats about 2000 kids",
            eventResponse.draft()
        );

        assertThat(response.readyForPlan()).isFalse();
        assertThat(response.missingFields()).containsExactly("planningBudget", "location");
        assertThat(response.nextQuestion()).isEqualTo("What planning budget should the event stay within?");
        assertThat(response.plannerQuestions()).isEmpty();
        assertThat(response.draft().eventType()).isEqualTo(EventType.OTHER);
        assertThat(response.draft().attendeeCount()).isEqualTo(2000);
        assertThat(response.draft().planningBudget()).isNull();
        assertThat(response.draft().location()).isNull();
        assertThat(response.reply()).contains("2000 attendees");
        assertThat(response.reply()).contains("the planning budget and the location");
        assertThat(response.budgetNotes()).containsExactly(
            "Budget will heavily depend on catering and entertainment choices."
        );
    }

    @Test
    @DisplayName("updates stale attendee counts and captures loose venue phrases")
    void shouldUpdateStaleAttendeesAndCaptureLooseVenuePhrases() {
        StubPlanningAgentGateway gateway = new StubPlanningAgentGateway(
            new PlanningAgentGateway.PlanningAgentInsight(null, null, List.of(), List.of(), List.of())
        );
        PlanAgentService service = serviceWith(gateway);

        PlanAgentResponse firstResponse = service.continuePlanning("Conference, 300 guests, AV", null);
        PlanAgentResponse correctedResponse = service.continuePlanning(
            "lets do 5000 guest on a budget of 20m",
            firstResponse.draft()
        );
        PlanAgentResponse response = service.continuePlanning(
            "oh yes, ikorodu town hall would be nice",
            correctedResponse.draft()
        );

        assertThat(correctedResponse.draft().eventType()).isEqualTo(EventType.CONFERENCE);
        assertThat(correctedResponse.draft().attendeeCount()).isEqualTo(5000);
        assertThat(correctedResponse.draft().planningBudget()).isEqualByComparingTo(BigDecimal.valueOf(20_000_000));
        assertThat(response.readyForPlan()).isTrue();
        assertThat(response.nextQuestion()).isNull();
        assertThat(response.draft().eventType()).isEqualTo(EventType.CONFERENCE);
        assertThat(response.draft().attendeeCount()).isEqualTo(5000);
        assertThat(response.draft().planningBudget()).isEqualByComparingTo(BigDecimal.valueOf(20_000_000));
        assertThat(response.draft().location()).isEqualTo("ikorodu town hall");
        assertThat(response.reply()).contains("enough to produce a first service plan");
    }

    @Test
    @DisplayName("recognizes birthday party as a social event during conversation")
    void shouldRecognizeBirthdayPartyDuringConversation() {
        StubPlanningAgentGateway gateway = new StubPlanningAgentGateway(
            new PlanningAgentGateway.PlanningAgentInsight(null, null, List.of(), List.of(), List.of())
        );
        PlanAgentService service = serviceWith(gateway);

        PlanAgentResponse greetingResponse = service.continuePlanning("hello there", null);
        PlanAgentResponse response = service.continuePlanning("it is a birthday party", greetingResponse.draft());

        assertThat(response.readyForPlan()).isFalse();
        assertThat(response.draft().eventType()).isEqualTo(EventType.OTHER);
        assertThat(response.missingFields()).containsExactly("attendeeCount", "planningBudget", "location");
        assertThat(response.reply()).contains("a social or custom event");
        assertThat(response.nextQuestion()).isEqualTo("How many attendees should we plan for?");
    }

    @Test
    @DisplayName("does not treat greeting text as a location")
    void shouldNotTreatGreetingTextAsLocation() {
        StubPlanningAgentGateway gateway = new StubPlanningAgentGateway(
            new PlanningAgentGateway.PlanningAgentInsight(
                null,
                "What type of event are you planning?",
                List.of(),
                List.of("We'll discuss budget after we know more about the event."),
                List.of("What type of event are you planning?")
            )
        );
        PlanAgentService service = serviceWith(gateway);

        PlanAgentResponse response = service.continuePlanning("hi there", null);

        assertThat(response.readyForPlan()).isFalse();
        assertThat(response.missingFields())
            .containsExactly("eventType", "attendeeCount", "planningBudget", "location");
        assertThat(response.nextQuestion()).isNull();
        assertThat(response.draft().location()).isNull();
        assertThat(response.reply()).isEqualTo("Hi. What type of event are you planning?");
        assertThat(response.reply()).doesNotContain("location hi there");
        assertThat(response.budgetNotes()).isEmpty();
    }

    @Test
    @DisplayName("keeps repeated greetings conversational when the UI sends back an empty draft")
    void shouldKeepRepeatedGreetingsConversationalWithEmptyDraft() {
        StubPlanningAgentGateway gateway = new StubPlanningAgentGateway(
            new PlanningAgentGateway.PlanningAgentInsight(
                "Hello. I can help with Eventorch planning questions or start an event brief.",
                "What type of event are you planning?",
                List.of(),
                List.of("We'll discuss budget after we know more about the event."),
                List.of("What type of event are you planning?")
            )
        );
        PlanAgentService service = serviceWith(gateway);

        PlanAgentResponse firstResponse = service.continuePlanning("hi there", null);
        PlanAgentResponse response = service.continuePlanning("hello there", firstResponse.draft());

        assertThat(response.reply())
            .isEqualTo("Hello. I can help with Eventorch planning questions or start an event brief.");
        assertThat(response.nextQuestion()).isNull();
        assertThat(response.budgetNotes()).isEmpty();
        assertThat(response.draft().location()).isNull();
        assertThat(response.reply()).doesNotContain("I have the start of the event brief");
    }

    @Test
    @DisplayName("uses high confidence AI interpretation before deterministic fallback")
    void shouldUseHighConfidenceAiInterpretationBeforeFallback() {
        StubPlanningAgentGateway gateway = new StubPlanningAgentGateway(
            new PlanningAgentGateway.PlanningAgentInsight(
                null,
                null,
                List.of(),
                List.of(),
                List.of()
            ),
            new PlanAgentInterpretation(
                PlanAgentIntent.UPDATE_DRAFT,
                new PlanAgentExtractedFields(
                    null,
                    EventType.TRAINING_BOOTCAMP,
                    "Abuja",
                    40,
                    BigDecimal.valueOf(800_000),
                    null,
                    PlanComplexity.STANDARD,
                    List.of()
                ),
                new PlanAgentFieldConfidence(0.9, 0.9, 0.98, 0.95, null, 0.8),
                List.of(),
                "ASK_MISSING_FIELD"
            )
        );
        PlanAgentService service = serviceWith(gateway);

        PlanAgentResponse response = service.continuePlanning(
            "We are thinking of a learning thing for the cohort. Abuja, maybe forty people, budget 800k",
            null
        );

        assertThat(response.draft().eventType()).isEqualTo(EventType.TRAINING_BOOTCAMP);
        assertThat(response.draft().location()).isEqualTo("Abuja");
        assertThat(response.draft().attendeeCount()).isEqualTo(40);
        assertThat(response.draft().planningBudget()).isEqualByComparingTo(BigDecimal.valueOf(800_000));
        assertThat(response.missingFields()).isEmpty();
    }

    @Test
    @DisplayName("does not overwrite existing draft with low confidence AI interpretation")
    void shouldNotOverwriteExistingDraftWithLowConfidenceAiInterpretation() {
        StubPlanningAgentGateway gateway = new StubPlanningAgentGateway(
            new PlanningAgentGateway.PlanningAgentInsight(
                null,
                null,
                List.of(),
                List.of(),
                List.of()
            ),
            new PlanAgentInterpretation(
                PlanAgentIntent.UPDATE_DRAFT,
                new PlanAgentExtractedFields(
                    null,
                    EventType.CONFERENCE,
                    "Kano",
                    700,
                    BigDecimal.valueOf(10_000_000),
                    null,
                    PlanComplexity.COMPREHENSIVE,
                    List.of()
                ),
                new PlanAgentFieldConfidence(0.4, 0.4, 0.4, 0.4, null, 0.4),
                List.of("User may be describing another option."),
                "ASK_CLARIFICATION"
            )
        );
        PlanAgentService service = serviceWith(gateway);
        PlanAgentDraft currentDraft = new PlanAgentDraft(
            null,
            EventType.WEDDING,
            "Lagos",
            250,
            BigDecimal.valueOf(5_000_000),
            null,
            PlanComplexity.STANDARD,
            List.of()
        );

        PlanAgentResponse response = service.continuePlanning("maybe another option", currentDraft);

        assertThat(response.draft().eventType()).isEqualTo(EventType.WEDDING);
        assertThat(response.draft().location()).isEqualTo("Lagos");
        assertThat(response.draft().attendeeCount()).isEqualTo(250);
        assertThat(response.draft().planningBudget()).isEqualByComparingTo(BigDecimal.valueOf(5_000_000));
    }

    @Test
    @DisplayName("allows natural AI replies for non-planning product questions")
    void shouldAllowNaturalAiRepliesForNonPlanningProductQuestions() {
        StubPlanningAgentGateway gateway = new StubPlanningAgentGateway(
            new PlanningAgentGateway.PlanningAgentInsight(
                "Eventorch helps you turn an event idea into a structured service plan.",
                "What event would you like to plan?",
                List.of(),
                List.of("No budget needed for this answer."),
                List.of()
            ),
            new PlanAgentInterpretation(
                PlanAgentIntent.ASK_QUESTION,
                PlanAgentExtractedFields.empty(),
                PlanAgentFieldConfidence.empty(),
                List.of(),
                null
            )
        );
        PlanAgentService service = serviceWith(gateway);

        PlanAgentResponse response = service.continuePlanning("what does this app do?", null);

        assertThat(response.reply())
            .isEqualTo("Eventorch helps you turn an event idea into a structured service plan.");
        assertThat(response.nextQuestion()).isNull();
        assertThat(response.budgetNotes()).isEmpty();
        assertThat(response.missingFields())
            .containsExactly("eventType", "attendeeCount", "planningBudget", "location");
    }

    @Test
    @DisplayName("handles experiential relaunch transcript without looping on event type or capturing a stray 'house guest' location")
    void shouldHandleExperientialRelaunchTranscriptWithoutLooping() {
        StubPlanningAgentGateway gateway = new StubPlanningAgentGateway(
            new PlanningAgentGateway.PlanningAgentInsight(null, null, List.of(), List.of(), List.of()),
            new PlanAgentInterpretation(
                PlanAgentIntent.UPDATE_DRAFT,
                new PlanAgentExtractedFields(
                    null, null, "house guest", null, null, null, null, List.of()
                ),
                new PlanAgentFieldConfidence(null, 0.95, null, null, null, null),
                List.of(),
                null
            )
        );
        PlanAgentService service = serviceWith(gateway);

        String firstMessage = "Develop a experiencial inhouse relaunch plan for guinness malt can drink , "
            + "after planning give me a cordination and execution breakdown/plan, "
            + "i also want a 3d model of the look and feel of the event... "
            + "also let me know the cost implication for 500 in house guest";
        PlanAgentResponse first = service.continuePlanning(firstMessage, null);
        PlanAgentResponse second = service.continuePlanning("its a coperate event", first.draft());

        assertThat(first.draft().eventType()).isEqualTo(EventType.PRODUCT_LAUNCH);
        assertThat(first.draft().attendeeCount()).isEqualTo(500);
        assertThat(first.draft().location()).isNull();
        assertThat(first.missingFields()).doesNotContain("eventType", "attendeeCount");

        assertThat(second.draft().eventType()).isEqualTo(EventType.CORPORATE_EVENT);
        assertThat(second.draft().attendeeCount()).isEqualTo(500);
        assertThat(second.draft().location()).isNull();
        assertThat(second.missingFields()).doesNotContain("eventType", "attendeeCount");
    }

    @Test
    @DisplayName("recognizes broader product-launch phrasing such as launch event and brand activation")
    void shouldRecognizeBroaderProductLaunchPhrasing() {
        StubPlanningAgentGateway gateway = new StubPlanningAgentGateway(
            new PlanningAgentGateway.PlanningAgentInsight(null, null, List.of(), List.of(), List.of())
        );
        PlanAgentService service = serviceWith(gateway);

        assertThat(service.continuePlanning("planning an in-house launch event for 200 guests", null)
            .draft().eventType()).isEqualTo(EventType.PRODUCT_LAUNCH);
        assertThat(service.continuePlanning("we want a brand activation in lagos", null)
            .draft().eventType()).isEqualTo(EventType.PRODUCT_LAUNCH);
        assertThat(service.continuePlanning("experiential launch for our new beverage", null)
            .draft().eventType()).isEqualTo(EventType.PRODUCT_LAUNCH);
    }

    @Test
    @DisplayName("rejects AI-supplied location values that look like non-location phrases")
    void shouldRejectAiHallucinatedNonLocationValues() {
        StubPlanningAgentGateway gateway = new StubPlanningAgentGateway(
            new PlanningAgentGateway.PlanningAgentInsight(null, null, List.of(), List.of(), List.of()),
            new PlanAgentInterpretation(
                PlanAgentIntent.UPDATE_DRAFT,
                new PlanAgentExtractedFields(
                    null, null, "house guest", null, null, null, null, List.of()
                ),
                new PlanAgentFieldConfidence(null, 0.95, null, null, null, null),
                List.of(),
                null
            )
        );
        PlanAgentService service = serviceWith(gateway);

        PlanAgentResponse response = service.continuePlanning("its a coperate event", null);

        assertThat(response.draft().eventType()).isEqualTo(EventType.CORPORATE_EVENT);
        assertThat(response.draft().location()).isNull();
        assertThat(response.missingFields()).contains("location");
    }

    @Test
    @DisplayName("uses safe fallback for product questions when AI gives no reply")
    void shouldUseSafeFallbackForProductQuestionsWhenAiGivesNoReply() {
        StubPlanningAgentGateway gateway = new StubPlanningAgentGateway(
            new PlanningAgentGateway.PlanningAgentInsight(null, null, List.of(), List.of(), List.of()),
            new PlanAgentInterpretation(
                PlanAgentIntent.ASK_QUESTION,
                PlanAgentExtractedFields.empty(),
                PlanAgentFieldConfidence.empty(),
                List.of(),
                null
            )
        );
        PlanAgentService service = serviceWith(gateway);

        PlanAgentResponse response = service.continuePlanning("what does this app do?", null);

        assertThat(response.reply()).contains("Eventorch helps planners");
        assertThat(response.nextQuestion()).isNull();
        assertThat(response.budgetNotes()).isEmpty();
    }

    private record StubPlanningAgentGateway(
        PlanningAgentGateway.PlanningAgentInsight insight,
        PlanAgentInterpretation interpretation
    ) implements PlanningAgentGateway {

        private StubPlanningAgentGateway(PlanningAgentGateway.PlanningAgentInsight insight) {
            this(insight, PlanAgentInterpretation.empty());
        }

        @Override
        public String providerName() {
            return "test-ai";
        }

        @Override
        public boolean available() {
            return true;
        }

        @Override
        public PlanAgentInterpretation interpret(PlanningAgentPrompt prompt) {
            return interpretation;
        }

        @Override
        public PlanningAgentInsight advise(PlanningAgentPrompt prompt) {
            return insight;
        }
    }

    private PlanAgentService serviceWith(PlanningAgentGateway gateway) {
        return new PlanAgentService(gateway, new PlanFallbackInterpreter(), new PlanDraftMerger());
    }
}
