package org.i19n.eventorch.modules.event.application.plan;

import org.i19n.eventorch.modules.event.application.plan.enums.PlanComplexity;
import org.i19n.eventorch.modules.event.application.plan.model.EventTypeDefinition;
import org.i19n.eventorch.modules.event.domain.enums.DependencyType;
import org.i19n.eventorch.modules.event.domain.enums.EventType;
import org.i19n.eventorch.modules.event.domain.enums.ServiceTiming;

import java.math.BigDecimal;
import java.util.EnumSet;
import java.util.List;
import java.util.Set;

public final class PlanTemplateCatalog {

    private static final Set<EventType> ALL_EVENT_TYPES = EnumSet.allOf(EventType.class);

    private static final List<PlanServiceTemplate> SERVICES = List.of(
        service("venue-readiness", "Venue & Event Ground Readiness", ServiceTiming.PRE_EVENT, "75000", "300",
            PlanComplexity.SIMPLE, ALL_EVENT_TYPES),
        service("power-backup", "Generator & Power Backup (I Pass My Neighbour)", ServiceTiming.PRE_EVENT, "120000", "100",
            PlanComplexity.SIMPLE, ALL_EVENT_TYPES),
        service("tent-seating", "Canopy, Tent & Seating Layout", ServiceTiming.PRE_EVENT, "90000", "400",
            PlanComplexity.SIMPLE, ALL_EVENT_TYPES),
        service("catering-kitchen", "Jollof & Small Chops Kitchen Prep", ServiceTiming.HYBRID, "250000", "1800",
            PlanComplexity.STANDARD, ALL_EVENT_TYPES),
        service("sound-dj", "Sound System & DJ Engineering", ServiceTiming.HYBRID, "150000", "350",
            PlanComplexity.STANDARD, ALL_EVENT_TYPES),
        service("decor-styling", "Asoebi & Floral Décor Styling", ServiceTiming.EVENT_DAY, "180000", "500",
            PlanComplexity.STANDARD, ALL_EVENT_TYPES),
        service("guest-reception", "Guest Check-in & Asoebi Reception", ServiceTiming.EVENT_DAY, "70000", "250",
            PlanComplexity.STANDARD, ALL_EVENT_TYPES),
        service("mc-program", "MC & Event Program Direction", ServiceTiming.EVENT_DAY, "85000", "120",
            PlanComplexity.STANDARD, ALL_EVENT_TYPES),
        service("photo-video", "Photo & Video Coverage (Photo + Video)", ServiceTiming.EVENT_DAY, "200000", "300",
            PlanComplexity.STANDARD, ALL_EVENT_TYPES),
        service("security", "Event Security & Crowd Management", ServiceTiming.EVENT_DAY, "95000", "200",
            PlanComplexity.COMPREHENSIVE, ALL_EVENT_TYPES),
        service("transport-shuttle", "Guest Transport & Shuttle Ops", ServiceTiming.HYBRID, "130000", "150",
            PlanComplexity.STANDARD, ALL_EVENT_TYPES),
        service("speaker-agenda", "Speaker & MC Briefing Coordination", ServiceTiming.HYBRID, "65000", "120",
            PlanComplexity.STANDARD, Set.of(EventType.CORPORATE_EVENT, EventType.CONFERENCE, EventType.PRODUCT_LAUNCH)),
        service("registration-badging", "Guest List & ID Check-in Kiosk", ServiceTiming.HYBRID, "70000", "300",
            PlanComplexity.STANDARD, Set.of(EventType.CONFERENCE, EventType.TRAINING_BOOTCAMP, EventType.PRODUCT_LAUNCH)),
        service("post-event-closeout", "Owambe Wrap & Vendor Settlement", ServiceTiming.POST_EVENT, "40000", "80",
            PlanComplexity.SIMPLE, ALL_EVENT_TYPES)
                                                                     );

    private static final List<PlanDependencyTemplate> DEPENDENCIES = List.of(
        dependency("venue-readiness", "power-backup",
            "Generator cannot be positioned until the venue layout is confirmed."),
        dependency("venue-readiness", "tent-seating",
            "Canopy and chairs go up after the venue grounds are marked and cleaned."),
        dependency("venue-readiness", "catering-kitchen",
            "Catering needs the venue kitchen tent area allocated before prep can start."),
        dependency("power-backup", "sound-dj",
            "Sound system cannot be tested until the generator is on-site and connected."),
        dependency("tent-seating", "decor-styling",
            "Asoebi drapes and floral arches are installed after the tent frame is up."),
        dependency("sound-dj", "mc-program",
            "MC needs microphones and speakers live before the program can begin."),
        dependency("decor-styling", "guest-reception",
            "Guests must arrive to a fully decorated hall — wedding reception cannot start otherwise."),
        dependency("catering-kitchen", "guest-reception",
            "Small chops and jollof must be prepped before guests are seated and served."),
        dependency("venue-readiness", "security",
            "Security team cannot define access points without knowing the venue layout."),
        dependency("guest-reception", "photo-video",
            "Photographers need guests and the reception action before coverage starts."),
        dependency("guest-reception", "transport-shuttle",
            "Shuttle timings are planned around the guest arrival and departure schedule."),
        dependency("mc-program", "post-event-closeout",
            "The programme determines when closeout — vendor payments and site handover — can begin.")
                                                                                );

    private PlanTemplateCatalog() {
    }

    public static EventTypeDefinition definitionFor(EventType eventType, PlanComplexity complexity) {
        return EventTypeDefinitionCatalog.definitionFor(eventType, complexity, SERVICES, DEPENDENCIES);
    }

    static List<PlanServiceTemplate> servicesFor(EventType eventType, PlanComplexity complexity) {
        return definitionFor(eventType, complexity).getRequiredServices();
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
        return new PlanDependencyTemplate(upstreamKey, downstreamKey, DependencyType.FS, true, 0, true,
            "Downstream service depends on upstream service readiness.");
    }

    private static PlanDependencyTemplate dependency(String upstreamKey, String downstreamKey, String reason) {
        return new PlanDependencyTemplate(upstreamKey, downstreamKey, DependencyType.FS, true, 0, true, reason);
    }
}
