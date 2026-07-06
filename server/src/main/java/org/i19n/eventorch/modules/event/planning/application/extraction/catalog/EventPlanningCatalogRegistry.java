package org.i19n.eventorch.modules.event.planning.application.extraction.catalog;

import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;
import org.springframework.stereotype.Component;

import java.util.List;
import java.util.Map;

import static java.util.function.Function.identity;
import static java.util.stream.Collectors.toMap;

@Component
public class EventPlanningCatalogRegistry {

    private final Map<EventType, EventPlanningCatalog> byType;

    public EventPlanningCatalogRegistry(List<EventPlanningCatalog> catalogs) {
        this.byType = catalogs.stream()
            .collect(toMap(EventPlanningCatalog::eventType, identity()));
    }

    public EventPlanningCatalog forEventType(EventType type) {
        EventPlanningCatalog catalog = byType.get(type);
        if (catalog == null) {
            throw new IllegalStateException("No catalog registered for event type: " + type);
        }
        return catalog;
    }
}
