package org.i19n.eventorch.modules.event.application.extraction.catalog;

import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.domain.enums.EventType;

import java.util.List;

public interface EventPlanningCatalog {

    EventType eventType();

    List<EventCatalogEntry> requiredServices(String subtypeName);

    List<WorkstreamTemplate> requiredWorkstreams(String subtypeName);

    List<RiskTemplate> defaultRisks(String subtypeName);

    List<EventCatalogEntry> applyConditionals(
        List<EventCatalogEntry> base,
        CorporateEventNormalization normalization
    );
}
