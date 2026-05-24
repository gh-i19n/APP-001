package org.i19n.eventorch.modules.event.application.plan;

import org.i19n.eventorch.modules.event.application.plan.model.BriefInterpretation;
import org.i19n.eventorch.modules.event.application.plan.model.PlanProposal;
import org.i19n.eventorch.modules.event.application.plan.model.PlanningBriefField;
import org.i19n.eventorch.modules.event.application.plan.model.PlanningBriefForm;
import org.i19n.eventorch.modules.event.application.plan.model.PlanningBriefSection;
import org.i19n.eventorch.modules.event.application.plan.model.ProposedRisk;
import org.i19n.eventorch.modules.event.application.plan.model.ProposedService;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;
import org.junit.jupiter.api.Test;

import java.math.BigDecimal;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class PlanningBriefFormBuilderTest {

    @Test
    void buildsPlanningFormFromProfessionalBriefSections() {
        String brief = """
            EVENT NAME:
            Eventorch: From Event Idea to Coordinated Execution

            EVENT TYPE:
            Technology Product Launch / SaaS Product Showcase

            ------------------------------------------------------------
            2. EVENT DETAILS
            ------------------------------------------------------------

            Event Name:
            Eventorch: From Event Idea to Coordinated Execution

            Estimated In-Person Attendance:
            100 - 150 guests

            ------------------------------------------------------------
            9. PROPOSED BUDGET
            ------------------------------------------------------------

            Recommended Budget Range:
            GBP 18,000 - GBP 25,000

            Estimated Total:
            GBP 18,000 - GBP 35,000

            ------------------------------------------------------------
            13. EVENT AGENDA
            ------------------------------------------------------------

            4:00 PM - Vendor Arrival and Final Setup
            5:00 PM - Guest Registration Opens

            ------------------------------------------------------------
            20. RISK AND CONTINGENCY PLAN
            ------------------------------------------------------------

            Risk:
            Product demo fails

            Mitigation:
            Prepare backup demo video, screenshots, and offline walkthrough.
            """;
        BriefInterpretation interpretation = new BriefInterpretation(
            "Eventorch: From Event Idea to Coordinated Execution",
            EventType.PRODUCT_LAUNCH,
            null,
            null,
            null,
            null,
            150,
            BigDecimal.valueOf(25000),
            null,
            brief,
            List.of(),
            List.of(),
            List.of("AV production"),
            brief
        ).withDefaults();
        PlanProposal proposal = new PlanProposal(
            brief,
            interpretation,
            List.of(new ProposedService(
                "AV production",
                ServiceTiming.EVENT_DAY,
                BigDecimal.valueOf(6000),
                null,
                null,
                "Support launch presentation.",
                "Technical requirements"
            )),
            List.of(),
            List.of(new ProposedRisk(
                "Product demo fails",
                "HIGH",
                "Prepare backup demo video.",
                "Technical",
                "Risk and contingency plan"
            )),
            List.of()
        );

        PlanningBriefForm form = PlanningBriefFormBuilder.from(proposal);

        assertThat(form.phase()).isEqualTo("PLANNING");
        assertThat(form.sections()).extracting(PlanningBriefSection::key)
            .contains(
                "planning_summary",
                "brief_event_details",
                "brief_proposed_budget",
                "brief_event_agenda",
                "brief_risk_and_contingency_plan",
                "planning_outputs"
            );
        assertThat(fields(form)).anySatisfy(field -> {
            assertThat(field.key()).isEqualTo("event_name");
            assertThat(field.value()).contains("Eventorch");
            assertThat(field.required()).isTrue();
        });
        assertThat(fields(form)).anySatisfy(field -> {
            assertThat(field.label()).isEqualTo("Recommended Budget Range");
            assertThat(field.fieldType()).isEqualTo("MONEY");
            assertThat(field.sourceLabel()).isEqualTo("PROPOSED BUDGET");
        });
        assertThat(fields(form)).anySatisfy(field -> {
            assertThat(field.key()).isEqualTo("brief_event_agenda_notes");
            assertThat(field.fieldType()).isEqualTo("LIST");
            assertThat(field.value()).contains("Guest Registration Opens");
        });
        assertThat(fields(form)).anySatisfy(field -> {
            assertThat(field.key()).isEqualTo("proposed_services");
            assertThat(field.value()).contains("AV production");
        });
    }

    private static List<PlanningBriefField> fields(PlanningBriefForm form) {
        return form.sections().stream()
            .flatMap(section -> section.fields().stream())
            .toList();
    }
}
