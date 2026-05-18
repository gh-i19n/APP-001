package org.i19n.eventorch.modules.event.application.plan;

import org.i19n.eventorch.modules.event.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;

import java.math.BigDecimal;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

final class PlanTemplateCatalog {

    private static final Set<EventType> ALL_EVENT_TYPES = EnumSet.allOf(EventType.class);

    private static final List<PlanServiceTemplate> SERVICES = List.of(
        service("venue-readiness", "Venue & Site Readiness", ServiceTiming.PRE_EVENT, "75000", "300",
            PlanComplexity.SIMPLE, ALL_EVENT_TYPES),
        service("run-of-show", "Run of Show & Production Plan", ServiceTiming.PRE_EVENT, "50000", "120",
            PlanComplexity.SIMPLE, ALL_EVENT_TYPES),
        service("vendor-coordination", "Vendor Coordination", ServiceTiming.HYBRID, "60000", "180",
            PlanComplexity.STANDARD, ALL_EVENT_TYPES),
        service("guest-experience", "Guest Experience & Front Desk", ServiceTiming.EVENT_DAY, "45000", "250",
            PlanComplexity.STANDARD, ALL_EVENT_TYPES),
        service("event-operations", "Event Operations Control", ServiceTiming.EVENT_DAY, "90000", "220",
            PlanComplexity.SIMPLE, ALL_EVENT_TYPES),
        service("post-event-closeout", "Post Event Closeout", ServiceTiming.POST_EVENT, "30000", "80",
            PlanComplexity.SIMPLE, ALL_EVENT_TYPES),
        service("speaker-agenda", "Speaker & Agenda Management", ServiceTiming.HYBRID, "65000", "120",
            PlanComplexity.STANDARD, Set.of(EventType.CORPORATE_EVENT, EventType.CONFERENCE, EventType.PRODUCT_LAUNCH)),
        service("av-production", "AV & Presentation Support", ServiceTiming.HYBRID, "120000", "350",
            PlanComplexity.STANDARD, Set.of(EventType.CORPORATE_EVENT, EventType.CONFERENCE, EventType.PRODUCT_LAUNCH)),
        service("ceremony-coordination", "Ceremony Coordination", ServiceTiming.EVENT_DAY, "55000", "150",
            PlanComplexity.SIMPLE, Set.of(EventType.WEDDING)),
        service("catering-bar", "Catering & Bar Operations", ServiceTiming.HYBRID, "180000", "1800",
            PlanComplexity.STANDARD, Set.of(EventType.WEDDING, EventType.FESTIVAL, EventType.CORPORATE_EVENT)),
        service("registration-badging", "Registration & Badging", ServiceTiming.HYBRID, "70000", "300",
            PlanComplexity.STANDARD, Set.of(EventType.CONFERENCE, EventType.TRAINING_BOOTCAMP, EventType.PRODUCT_LAUNCH)),
        service("security-crowd-control", "Security & Crowd Control", ServiceTiming.EVENT_DAY, "85000", "200",
            PlanComplexity.COMPREHENSIVE, Set.of(EventType.FESTIVAL, EventType.CONFERENCE, EventType.PRODUCT_LAUNCH)),
        service("communications", "Stakeholder Communications", ServiceTiming.HYBRID, "40000", "60",
            PlanComplexity.COMPREHENSIVE, ALL_EVENT_TYPES)
                                                                     );

    private static final List<PlanDependencyTemplate> DEPENDENCIES = List.of(
        dependency("venue-readiness", "vendor-coordination"),
        dependency("venue-readiness", "event-operations"),
        dependency("run-of-show", "event-operations"),
        dependency("vendor-coordination", "event-operations"),
        dependency("guest-experience", "event-operations"),
        dependency("event-operations", "post-event-closeout"),
        dependency("speaker-agenda", "av-production"),
        dependency("registration-badging", "event-operations"),
        dependency("security-crowd-control", "event-operations"),
        dependency("communications", "guest-experience")
                                                                            );

    private PlanTemplateCatalog() {
    }

    static List<PlanServiceTemplate> servicesFor(EventType eventType, PlanComplexity complexity) {
        return SERVICES.stream()
            .filter(template -> template.appliesTo(eventType, complexity))
            .toList();
    }

    static List<PlanDependencyTemplate> dependencies() {
        return DEPENDENCIES;
    }

    private static PlanServiceTemplate service(
        String key,
        String name,
        ServiceTiming timing,
        String baseBudget,
        String perAttendeeBudget,
        PlanComplexity minimumComplexity,
        Set<EventType> eventTypes
    ) {
        return new PlanServiceTemplate(
            key,
            name,
            timing,
            new BigDecimal(baseBudget),
            new BigDecimal(perAttendeeBudget),
            minimumComplexity,
            eventTypes
        );
    }

    private static PlanDependencyTemplate dependency(String upstreamKey, String downstreamKey) {
        return new PlanDependencyTemplate(
            upstreamKey,
            downstreamKey,
            DependencyType.FS,
            true,
            0,
            true,
            "Downstream service depends on upstream service readiness."
        );
    }
}
