package org.i19n.eventorch.modules.event.application.extraction.catalog;

import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventPlanningCatalog;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventPlanningCatalogRegistry;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.RiskTemplate;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.WorkstreamDefinition;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;
import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.junit.jupiter.api.Assertions.assertThrows;

class EventPlanningCatalogRegistryTest {

    private final EventPlanningCatalog corporate = new EventPlanningCatalog() {
        @Override
        public EventType eventType() {
            return EventType.CORPORATE_EVENT;
        }

        @Override
        public List<WorkstreamDefinition> workstreams(String s) {
            return List.of();
        }

        @Override
        public List<WorkstreamDefinition> resolvedWorkstreams(
                String s, CorporateEventNormalization n) {
            return List.of();
        }

        @Override
        public List<RiskTemplate> defaultRisks(String s) {
            return List.of();
        }
    };

    @Test
    void resolvesCatalogByEventType() {
        EventPlanningCatalogRegistry registry = new EventPlanningCatalogRegistry(List.of(corporate));
        assertSame(corporate, registry.forEventType(EventType.CORPORATE_EVENT));
    }

    @Test
    void throwsWhenEventTypeUnregistered() {
        EventPlanningCatalogRegistry registry = new EventPlanningCatalogRegistry(List.of());
        IllegalStateException ex = assertThrows(IllegalStateException.class,
                () -> registry.forEventType(EventType.CORPORATE_EVENT));
        assertEquals("No catalog registered for event type: CORPORATE_EVENT", ex.getMessage());
    }
}
