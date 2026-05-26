package org.i19n.eventorch.modules.event.application.extraction.catalog.corporate;

import org.i19n.eventorch.modules.event.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.application.extraction.catalog.EventPlanningCatalog;
import org.i19n.eventorch.modules.event.application.extraction.catalog.RiskTemplate;
import org.i19n.eventorch.modules.event.application.extraction.catalog.WorkstreamTemplate;
import org.i19n.eventorch.modules.event.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.domain.enums.Priority;
import org.i19n.eventorch.modules.event.domain.enums.ServiceCategory;
import org.i19n.eventorch.modules.event.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;

@Component
public class CorporateEventCatalog implements EventPlanningCatalog {

    private static final List<EventCatalogEntry> SHARED_BASELINE = List.of(
        new EventCatalogEntry("venue", "venue-and-space", "Venue",
            ServiceCategory.VENUE_AND_SPACE, Priority.CRITICAL, ServiceTiming.HYBRID,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Venue Manager", "No venue = no event", List.of()),
        new EventCatalogEntry("catering", "catering-and-hospitality", "Catering",
            ServiceCategory.CATERING_AND_HOSPITALITY, Priority.HIGH, ServiceTiming.EVENT_DAY,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Catering Manager", "Attendees without catering may be dissatisfied",
            List.of("registration")),
        new EventCatalogEntry("registration", "registration-and-delegates", "Registration",
            ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Registration Lead", "Cannot track attendance without registration",
            List.of()),
        new EventCatalogEntry("av-production", "av-production-and-tech", "AV Production",
            ServiceCategory.AV_AND_PRODUCTION, Priority.HIGH, ServiceTiming.HYBRID,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "AV Manager", "Poor AV can derail presentations",
            List.of("venue")),
        new EventCatalogEntry("branding-signage", "branding-print-signage", "Branding & Signage",
            ServiceCategory.BRANDING_AND_SIGNAGE, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Brand Manager", "Poor branding undermines professional image",
            List.of("venue")),
        new EventCatalogEntry("event-tech", "av-production-and-tech", "Event Technology",
            ServiceCategory.EVENT_TECHNOLOGY, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Event Tech Lead", "Registration / app / polling without infrastructure",
            List.of("registration")),
        new EventCatalogEntry("communications", "communications-and-marketing", "Communications",
            ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.MEDIUM, ServiceTiming.HYBRID,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Communications Manager", "Without comms, audience does not show up",
            List.of("registration")),
        new EventCatalogEntry("insurance-compliance", "risk-compliance-sustainability",
            "Insurance & Compliance",
            ServiceCategory.LEGAL_COMPLIANCE_AND_INSURANCE, Priority.HIGH, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Risk Manager", "Uninsured events carry financial risk",
            List.of("venue"))
    );

    @Override
    public EventType eventType() {
        return EventType.CORPORATE_EVENT;
    }

    @Override
    public List<EventCatalogEntry> requiredServices(String subtypeName) {
        List<EventCatalogEntry> result = new ArrayList<>(SHARED_BASELINE);
        result.addAll(subtypeExtras(subtypeName));
        return List.copyOf(result);
    }

    @Override
    public List<WorkstreamTemplate> requiredWorkstreams(String subtypeName) {
        return List.of();
    }

    @Override
    public List<RiskTemplate> defaultRisks(String subtypeName) {
        return List.of();
    }

    @Override
    public List<EventCatalogEntry> applyConditionals(
        List<EventCatalogEntry> base, CorporateEventNormalization normalization
    ) {
        return base;
    }

    private List<EventCatalogEntry> subtypeExtras(String subtypeName) {
        return List.of();
    }
}
