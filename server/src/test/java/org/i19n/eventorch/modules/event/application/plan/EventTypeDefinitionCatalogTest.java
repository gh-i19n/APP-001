package org.i19n.eventorch.modules.event.application.plan;

import org.i19n.eventorch.modules.event.application.plan.enums.PlanComplexity;
import org.i19n.eventorch.modules.event.application.plan.model.EventTypeDefinition;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import static org.assertj.core.api.Assertions.assertThat;

class EventTypeDefinitionCatalogTest {

    @Test
    @DisplayName("defines planner expectations independently from generation")
    void shouldDefinePlannerExpectations() {
        EventTypeDefinition definition = PlanTemplateCatalog.definitionFor(
            EventType.CORPORATE_EVENT,
            PlanComplexity.STANDARD
        );

        assertThat(definition.getEventType()).isEqualTo(EventType.CORPORATE_EVENT);
        assertThat(definition.getLabel()).isEqualTo("Corporate event");
        assertThat(definition.getSummary()).contains("Venue readiness");
        assertThat(definition.getDefaultAttendeeCount()).isPositive();
        assertThat(definition.getDefaultPlanningBudget()).isNotNull();
        assertThat(definition.getReadinessExpectations()).hasSize(3);
        assertThat(definition.requiredServiceCount()).isGreaterThan(0);
        assertThat(definition.defaultDependencyCount()).isGreaterThan(0);
    }

    @Test
    @DisplayName("filters services and dependencies by event type and complexity")
    void shouldFilterDefinitionByEventTypeAndComplexity() {
        EventTypeDefinition simpleConference = PlanTemplateCatalog.definitionFor(
            EventType.CONFERENCE,
            PlanComplexity.SIMPLE
        );
        EventTypeDefinition comprehensiveConference = PlanTemplateCatalog.definitionFor(
            EventType.CONFERENCE,
            PlanComplexity.COMPREHENSIVE
        );

        assertThat(comprehensiveConference.requiredServiceCount())
            .isGreaterThan(simpleConference.requiredServiceCount());
        assertThat(comprehensiveConference.getDefaultDependencies())
            .allSatisfy(dependency -> assertThat(comprehensiveConference.getRequiredServices())
                .extracting(PlanServiceTemplate::getKey)
                .contains(dependency.getUpstreamKey(), dependency.getDownstreamKey()));
    }
}
