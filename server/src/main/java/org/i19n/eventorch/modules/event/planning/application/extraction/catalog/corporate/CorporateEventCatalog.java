package org.i19n.eventorch.modules.event.planning.application.extraction.catalog.corporate;

import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventPlanningCatalog;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.RiskTemplate;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.TaskDefinition;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.ServiceDefinition;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.CapabilityPlan;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.TaskDefinition;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventCapability;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;
import org.i19n.eventorch.modules.event.planning.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceCategory;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.Arrays;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Supplies the deterministic corporate-event planning taxonomy.
 *
 * Each capability owns two independent kinds of work: external services bought
 * from a provider, and internal tasks the event team performs. They are
 * siblings — a task never lives inside a service, nor a service inside a task.
 */
@Component
@Slf4j
public class CorporateEventCatalog implements EventPlanningCatalog {

    private static final List<EventCatalogEntry> SHARED_BASELINE = List.of(
        new EventCatalogEntry("venue", EventCapability.VENUE_AND_PRODUCTION, "Venue Hire",
            ServiceCategory.VENUE_AND_SPACE, Priority.CRITICAL, ServiceTiming.HYBRID,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Venue Manager", "No venue = no event", List.of(),
            5, 90),
        new EventCatalogEntry("catering", EventCapability.HOSPITALITY_AND_TRAVEL, "Catering Service",
            ServiceCategory.CATERING_AND_HOSPITALITY, Priority.HIGH, ServiceTiming.EVENT_DAY,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Catering Manager", "Attendees without catering may be dissatisfied",
            List.of("registration"),
            3, 2),
        new EventCatalogEntry("registration", EventCapability.GUEST_MANAGEMENT, "Managed Registration",
            ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Registration Lead", "Cannot track attendance without registration",
            List.of(),
            10, 14),
        new EventCatalogEntry("av-production", EventCapability.VENUE_AND_PRODUCTION, "AV Production",
            ServiceCategory.AV_AND_PRODUCTION, Priority.HIGH, ServiceTiming.HYBRID,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "AV Manager", "Poor AV can derail presentations",
            List.of("venue"),
            4, 7),
        new EventCatalogEntry("branding-signage", EventCapability.MARKETING_AND_COMMS, "Branding, Print & Signage Production",
            ServiceCategory.BRANDING_AND_SIGNAGE, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Brand Manager", "Poor branding undermines professional image",
            List.of("venue"),
            7, 21),
        new EventCatalogEntry("event-tech", EventCapability.VENUE_AND_PRODUCTION, "Event Technology Platform",
            ServiceCategory.EVENT_TECHNOLOGY, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Event Tech Lead", "Registration / app / polling without infrastructure",
            List.of("registration"),
            5, 14),
        new EventCatalogEntry("communications", EventCapability.MARKETING_AND_COMMS, "Event Communications Agency",
            ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.MEDIUM, ServiceTiming.HYBRID,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Communications Manager", "Without comms, audience does not show up",
            List.of("registration"),
            8, 7),
        new EventCatalogEntry("insurance-compliance", EventCapability.RISK_AND_COMPLIANCE,
            "Event Insurance & Compliance Advisory",
            ServiceCategory.LEGAL_COMPLIANCE_AND_INSURANCE, Priority.HIGH, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Risk Manager", "Uninsured events carry financial risk",
            List.of("venue"),
            3, 30),
        new EventCatalogEntry("event-programme-management", EventCapability.PROGRAMME_AND_EXPERIENCE,
            "Programme Production & Content Support",
            ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Content Director", "No structured programme means the event has no backbone",
            List.of(),
            10, 60)
                                                                          );

    @Override
    public EventType eventType() {
        return EventType.CORPORATE_EVENT;
    }

    @Override
    public List<RiskTemplate> defaultRisks(String subtypeName) {
        return riskExtras(subtypeName);
    }

    /**
     * The whole vocabulary this event subtype may draw on, grouped by capability.
     *
     * <p>Every service is offered, none is automatic. Which of them the event
     * actually needs is decided once, by the budget estimate, from the
     * Understanding (ADR-019) — this catalog states what is possible, not what
     * is chosen. Tasks are different: they are the team's own work, not
     * purchased, so every capability carries all of its tasks.
     *
     * <p>{@code subtypeName} is accepted and ignored. The capability set is the
     * same for every corporate event by design; the parameter survives only
     * because {@code EventPlanningCatalog} is shared with event types that may
     * still vary by subtype. Nothing here should start reading it again.
     */
    @Override
    public List<CapabilityPlan> capabilities(String subtypeName) {
        List<EventCatalogEntry> entries = new ArrayList<>(SHARED_BASELINE);
        entries.addAll(CONDITIONAL_ENTRIES);
        entries.addAll(EXTENDED_ENTRIES);

        Map<EventCapability, List<EventCatalogEntry>> byCapability = entries.stream()
            .collect(Collectors.groupingBy(EventCatalogEntry::capability));

        // Declaration order, so every capability-ordered view — the Master Plan,
        // the chart of accounts — reads the same way.
        return Arrays.stream(EventCapability.values())
            .map(capability -> new CapabilityPlan(
                capability,
                byCapability.getOrDefault(capability, List.of()).stream()
                    .map(CorporateEventCatalog::toServiceDefinition)
                    .toList(),
                TASKS_BY_CAPABILITY.getOrDefault(capability, List.of())))
            .filter(plan -> !plan.isEmpty())
            .toList();
    }

    private static ServiceDefinition toServiceDefinition(EventCatalogEntry e) {
        return new ServiceDefinition(
            e.slug(), e.displayName(), e.category(),
            e.defaultPriority(), e.defaultTiming(), e.defaultStatus(),
            e.requiredPhase(), e.defaultOwnerRole(), e.riskIfMissing(),
            e.dependsOnSlugs(), e.durationDays(), e.finishByOffsetDays()
        );
    }

    private static final EventCatalogEntry ACCOMMODATION = new EventCatalogEntry(
        "accommodation", EventCapability.HOSPITALITY_AND_TRAVEL, "Hotel Accommodation",
        ServiceCategory.ACCOMMODATION, Priority.MEDIUM, ServiceTiming.HYBRID,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Logistics Coordinator", "Overnight delegates without rooms",
        List.of("registration"));

    private static final EventCatalogEntry TRANSPORT = new EventCatalogEntry(
        "transport-logistics", EventCapability.HOSPITALITY_AND_TRAVEL, "Ground Transport Provider",
        ServiceCategory.TRANSPORT_AND_LOGISTICS, Priority.MEDIUM, ServiceTiming.HYBRID,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Logistics Coordinator", "Delegates struggle with venue access",
        List.of("venue"));

    private static final EventCatalogEntry SECURITY = new EventCatalogEntry(
        "security", EventCapability.RISK_AND_COMPLIANCE, "Event Security & Access Control",
        ServiceCategory.SECURITY_AND_ACCESS_CONTROL, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Security Manager", "Safety incident or unauthorised access",
        List.of("venue"));

    private static final EventCatalogEntry PHOTOGRAPHY = new EventCatalogEntry(
        "photography-videography", EventCapability.MARKETING_AND_COMMS,
        "Photography & Videography Production",
        ServiceCategory.MEDIA_PHOTO_VIDEO, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Communications Manager", "Missed content capture opportunity",
        List.of("av-production"));

    private static final EventCatalogEntry SPEAKER_MGMT = new EventCatalogEntry(
        "speaker-management", EventCapability.PROGRAMME_AND_EXPERIENCE, "Speaker Bureau & Management",
        ServiceCategory.SPEAKER_MANAGEMENT, Priority.HIGH, ServiceTiming.HYBRID,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Content Director", "Speakers unprepared or unsupported",
        List.of("av-production"));

    private static final EventCatalogEntry SUSTAINABILITY = new EventCatalogEntry(
        "sustainability-reporting", EventCapability.RISK_AND_COMPLIANCE,
        "Sustainability Reporting Advisory",
        ServiceCategory.SUSTAINABILITY_AND_ESG, Priority.LOW, ServiceTiming.POST_EVENT,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Sustainability Officer", "ESG reporting commitments missed",
        List.of());

    /**
     * Services shared across every corporate subtype, kept apart from
     * {@code SHARED_BASELINE} only because they were once keyword-gated.
     *
     * <p>They are no longer gated: like every other catalog service they are
     * offered to the estimate, which selects from the Understanding. The retired
     * gate and why it failed are preserved under {@code depricated/}.
     */
    private static final List<EventCatalogEntry> CONDITIONAL_ENTRIES = List.of(
        ACCOMMODATION, TRANSPORT, SECURITY, PHOTOGRAPHY, SPEAKER_MGMT, SUSTAINABILITY
    );

    /**
     * Everything a corporate event can buy that the baseline does not already
     * name, filed under the thirteen lanes rather than behind an event subtype.
     *
     * <p>These were subtype-gated: trophy fabrication existed only for an
     * AWARDS_GALA, gift sourcing only for a CLIENT_APPRECIATION_EVENT, stand
     * build only for a TRADE_SHOW_EXPO. Real events do not partition that way. A
     * leadership summit with an awards dinner and delegate gifts is an ordinary
     * event, not three subtypes at once, and under the old model its awards and
     * gift spend could not reach the catalog at all — it surfaced as scope with
     * no catalog service, which is the planner being asked to hand-resolve a
     * gap the catalog created. The subtype was a guess about which services an
     * event would need, made before the brief was read; the estimate now makes
     * that choice from the Understanding, which is evidence rather than a guess.
     *
     * <p>Every entry here points at one of the thirteen base lanes. The lanes
     * the subtypes used to add have been folded into those: awards and
     * entertainment into Programme & Content, stand build and floor plan into
     * Venue & Site Operations, exhibitor and voting technology into Production &
     * Event Technology, gifts and training materials into Branding, Print &
     * Signage, media training and reveal film into Communications. A lane that
     * would hold a single service for a single subtype was never a distinct
     * accountability — it was a category label with an owner attached.
     */
    private static final List<EventCatalogEntry> EXTENDED_ENTRIES = List.of(
        // ── Programme & Content ──────────────────────────────────────────────
        externalService(
            "trophy-fabrication", EventCapability.PROGRAMME_AND_EXPERIENCE, "Trophy Fabrication",
            ServiceCategory.AWARDS_AND_ENTERTAINMENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
            "Ceremony Director", "Trophies not ready by ceremony", List.of()),
        externalService(
            "mc-host", EventCapability.PROGRAMME_AND_EXPERIENCE, "MC / Host",
            ServiceCategory.AWARDS_AND_ENTERTAINMENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Stage Manager", "Run of show drifts without a host", List.of("av-production")),
        externalService(
            "entertainment-production", EventCapability.PROGRAMME_AND_EXPERIENCE, "Entertainment Production",
            ServiceCategory.AWARDS_AND_ENTERTAINMENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Entertainment Producer", "Entertainment segment fails", List.of("av-production")),
        externalService(
            "evening-entertainment", EventCapability.PROGRAMME_AND_EXPERIENCE, "Evening Entertainment",
            ServiceCategory.AWARDS_AND_ENTERTAINMENT, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
            "Event Coordinator", "The evening ends without a memorable close",
            List.of("av-production")),
        externalService(
            "group-facilitation", EventCapability.PROGRAMME_AND_EXPERIENCE, "Group Facilitation",
            ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Facilitator", "Conversations lack structure and outcomes", List.of()),
        externalService(
            "team-building-activities", EventCapability.PROGRAMME_AND_EXPERIENCE,
            "Team-building Activity Provider",
            ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Facilitator", "The day feels like a regular workday", List.of("venue")),
        externalService(
            "networking-facilitation", EventCapability.PROGRAMME_AND_EXPERIENCE, "Networking Facilitator",
            ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Event Host", "Guests cluster in existing cliques", List.of()),
        externalService(
            "strategy-facilitation", EventCapability.PROGRAMME_AND_EXPERIENCE, "Strategy Facilitation",
            ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Strategy Director", "The session drifts without a facilitator", List.of()),
        externalService(
            "wellness-activities", EventCapability.PROGRAMME_AND_EXPERIENCE, "Wellness Activity Provider",
            ServiceCategory.OTHER, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
            "Wellness Coordinator", "A retreat feels like a meeting, not a reset", List.of()),
        externalService(
            "training-facilitator", EventCapability.PROGRAMME_AND_EXPERIENCE, "Training Facilitator",
            ServiceCategory.SPEAKER_MANAGEMENT, Priority.HIGH, ServiceTiming.HYBRID,
            "Training Lead", "Facilitator no-show or under-prepared", List.of()),
        externalService(
            "assessment-certification", EventCapability.PROGRAMME_AND_EXPERIENCE,
            "Assessment & Certification Provider",
            ServiceCategory.PROGRAMME_AND_CONTENT, Priority.MEDIUM, ServiceTiming.POST_EVENT,
            "Learning Designer", "No proof of learning outcomes", List.of()),
        externalService(
            "product-demo-station", EventCapability.PROGRAMME_AND_EXPERIENCE,
            "Product Demo Experience Production",
            ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Product Manager", "A failed demo undermines the announcement",
            List.of("av-production", "venue")),

        // ── Venue & Site Operations ──────────────────────────────────────────
        externalService(
            "floor-plan-design", EventCapability.VENUE_AND_PRODUCTION, "Exhibition Floor Plan Design",
            ServiceCategory.VENUE_AND_SPACE, Priority.HIGH, ServiceTiming.PRE_EVENT,
            "Floor Plan Designer", "Poor visitor flow", List.of("venue")),
        externalService(
            "stand-build", EventCapability.VENUE_AND_PRODUCTION, "Stand Build Contractor",
            ServiceCategory.OTHER, Priority.HIGH, ServiceTiming.PRE_EVENT,
            "Stand Build Lead", "Stands not ready by open", List.of("floor-plan-design")),

        // ── Production & Event Technology ────────────────────────────────────
        externalService(
            "breakout-rooms", EventCapability.VENUE_AND_PRODUCTION, "Breakout Room Production",
            ServiceCategory.AV_AND_PRODUCTION, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "AV Manager", "Breakout sessions fail without room tech",
            List.of("av-production", "venue")),
        externalService(
            "internal-streaming", EventCapability.VENUE_AND_PRODUCTION, "Managed Internal Streaming",
            ServiceCategory.EVENT_TECHNOLOGY, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "AV Manager", "Remote staff excluded", List.of("event-tech")),
        externalService(
            "voting-mechanism", EventCapability.VENUE_AND_PRODUCTION, "Electronic Voting Platform",
            ServiceCategory.EVENT_TECHNOLOGY, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Company Secretary", "Resolutions fail without valid voting", List.of("registration")),
        externalService(
            "lead-scanners", EventCapability.VENUE_AND_PRODUCTION, "Lead Scanner Hire",
            ServiceCategory.EVENT_TECHNOLOGY, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
            "Event Tech Lead", "Exhibitors cannot capture leads", List.of("event-tech")),

        // ── Guest & Registration Operations ──────────────────────────────────
        externalService(
            "visitor-mgmt", EventCapability.GUEST_MANAGEMENT, "Visitor Services Staffing",
            ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT, Priority.HIGH,
            ServiceTiming.EVENT_DAY, "Visitor Services Lead", "Long queues at entry",
            List.of("registration")),
        externalService(
            "assessment-stations", EventCapability.GUEST_MANAGEMENT,
            "Assessment Station Provider",
            ServiceCategory.OTHER, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Talent Acquisition Lead", "No structured candidate evaluation",
            List.of("registration")),

        // ── Branding, Print & Signage ────────────────────────────────────────
        externalService(
            "delegate-packs", EventCapability.MARKETING_AND_COMMS, "Delegate Pack Production",
            ServiceCategory.BRANDING_AND_SIGNAGE, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
            "Brand Manager", "Delegates lack essential event information",
            List.of("branding-signage")),
        externalService(
            "gift-curation", EventCapability.MARKETING_AND_COMMS, "Gift Sourcing & Fulfilment",
            ServiceCategory.BRANDING_AND_SIGNAGE, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
            "Brand Manager", "Generic gifts undermine the gesture", List.of("branding-signage")),
        externalService(
            "name-badges", EventCapability.MARKETING_AND_COMMS, "Name Badge Production",
            ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT, Priority.MEDIUM,
            ServiceTiming.PRE_EVENT, "Registration Lead", "Guests cannot identify each other",
            List.of("registration")),
        externalService(
            "training-materials", EventCapability.MARKETING_AND_COMMS,
            "Training Material Production",
            ServiceCategory.BRANDING_AND_SIGNAGE, Priority.HIGH, ServiceTiming.PRE_EVENT,
            "Learning Designer", "Delegates have no reference materials",
            List.of("branding-signage")),

        // ── Communications, Marketing & Media ────────────────────────────────
        externalService(
            "reveal-film", EventCapability.MARKETING_AND_COMMS, "Reveal Film Production",
            ServiceCategory.MEDIA_PHOTO_VIDEO, Priority.HIGH, ServiceTiming.PRE_EVENT,
            "Marketing Lead", "Missing the centrepiece moment", List.of("av-production")),
        externalService(
            "spokesperson-prep", EventCapability.MARKETING_AND_COMMS,
            "Spokesperson Media Training",
            ServiceCategory.SPEAKER_MANAGEMENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
            "Communications Manager", "Spokesperson off-message or unready", List.of()),

        // ── Catering & Hospitality ───────────────────────────────────────────
        externalService(
            "private-dining", EventCapability.HOSPITALITY_AND_TRAVEL, "Private Dining Service",
            ServiceCategory.CATERING_AND_HOSPITALITY, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Catering Manager", "Executive dining undermines the occasion", List.of("catering"))
    );

    /**
     * The internal work each capability owns, keyed by capability rather than by
     * lane.
     *
     * Tasks are unconditional: unlike services, they are not purchased, so they
     * do not depend on a budget line existing. A capability with tasks and no
     * services is a normal state, not an empty one.
     */
    private static final Map<EventCapability, List<TaskDefinition>> TASKS_BY_CAPABILITY = Map.ofEntries(
        Map.entry(EventCapability.PROGRAMME_AND_EXPERIENCE, List.of(
            task("build-event-programme", "Build and maintain the event programme",
                "Turn the approved concept into a timed programme with clear content ownership.", "Content Director", Priority.HIGH),
            task("coordinate-speakers-content", "Coordinate speakers and content owners",
                "Track briefs, submissions, reviews, permissions, and readiness for every contributor.", "Content Director", Priority.HIGH),
            task("approve-rehearsal-plan", "Approve the rehearsal plan",
                "Define who rehearses what, where, and when before the live event.", "Content Director", Priority.MEDIUM),
            task("commission-trophies", "Commission the trophies and awards",
                "Specify, order, and proof the physical awards against the ceremony's timeline.", "Ceremony Director", Priority.HIGH),
            task("define-ceremony-protocol", "Define the ceremony protocol",
                "Set the running order, presenter pairings, citation wording, and stage choreography.", "Ceremony Director", Priority.HIGH),
            task("secure-winner-confidentiality", "Secure winner confidentiality",
                "Control who knows the results before announcement, and how the embargo holds until then.", "Ceremony Director", Priority.MEDIUM),
            task("book-hosts-and-acts", "Book the host and entertainment",
                "Contract the host and acts, confirm their technical riders, and align them to the running order.", "Stage Manager", Priority.HIGH),
            task("plan-stage-production", "Plan the stage production",
                "Agree the staging, sound, and lighting the performance needs, and who supplies each part.", "Stage Manager", Priority.HIGH),
            task("run-stage-rehearsals", "Run stage rehearsals",
                "Rehearse transitions, cues, and changeovers with the crew who will call them live.", "Stage Manager", Priority.MEDIUM),
            task("design-learning-outcomes", "Define the learning outcomes",
                "State what a participant must be able to do afterwards that they could not do before.", "Learning Designer", Priority.HIGH),
            task("produce-course-materials", "Produce the course materials",
                "Author, review, and version the workbooks, slides, and exercises the sessions depend on.", "Learning Designer", Priority.HIGH),
            task("arrange-certification", "Arrange assessment and certification",
                "Set how competence is assessed and how certificates are issued and recorded.", "Learning Designer", Priority.MEDIUM),
            task("contract-facilitators", "Contract the facilitators",
                "Secure trainers with the right subject depth and confirm their availability against the schedule.", "Training Lead", Priority.HIGH),
            task("brief-facilitators", "Brief the facilitators",
                "Align every facilitator on outcomes, materials, and the cohort they are teaching.", "Training Lead", Priority.HIGH),
            task("assure-delivery-quality", "Assure delivery quality",
                "Observe delivery, collect participant feedback, and act on it between cohorts.", "Training Lead", Priority.MEDIUM)
        )),
        Map.entry(EventCapability.VENUE_AND_PRODUCTION, List.of(
            task("define-venue-brief", "Define the venue brief",
                "Confirm capacity, location, access, space, and operational requirements.", "Venue Manager", Priority.HIGH),
            task("approve-space-plan", "Approve the space and guest-flow plan",
                "Confirm how guests, teams, equipment, and programme activity move through the site.", "Venue Manager", Priority.HIGH),
            task("coordinate-site-access", "Coordinate site access and setup",
                "Align access windows, loading, setup, handover, and venue operating rules.", "Venue Manager", Priority.MEDIUM),
            task("define-production-requirements", "Define production and technology requirements",
                "Translate the programme and experience into staging, AV, broadcast, network, and platform needs.", "AV Manager", Priority.HIGH),
            task("approve-technical-plan", "Approve the technical production plan",
                "Confirm system design, responsibilities, tests, backups, and show-day support.", "AV Manager", Priority.HIGH),
            task("design-floor-plan", "Design the exhibition floor plan",
                "Lay out stands, aisles, and features against capacity, sightlines, and visitor flow.", "Floor Plan Designer", Priority.HIGH),
            task("approve-stand-builds", "Approve the stand builds",
                "Review each stand design against height, safety, and venue build rules before construction.", "Floor Plan Designer", Priority.HIGH),
            task("schedule-build-and-breakdown", "Schedule build and breakdown",
                "Sequence build, live, and breakdown windows with the venue and the contractors.", "Floor Plan Designer", Priority.MEDIUM)
        )),
        Map.entry(EventCapability.GUEST_MANAGEMENT, List.of(
            task("define-guest-journey", "Define the guest journey",
                "Plan invitations, registration, arrival, check-in, support, and departure.", "Registration Lead", Priority.HIGH),
            task("govern-registration-data", "Govern registration and guest data",
                "Confirm required data, consent, access, retention, and reporting rules.", "Registration Lead", Priority.HIGH),
            task("approve-onsite-flow", "Approve the onsite registration flow",
                "Confirm desks, staffing, queues, credentials, exceptions, and escalation.", "Registration Lead", Priority.MEDIUM),
            task("onboard-exhibitors", "Onboard the exhibitors",
                "Collect exhibitor requirements, deadlines, and compliance paperwork ahead of build.", "Exhibitor Coordinator", Priority.HIGH),
            task("provision-exhibitor-services", "Provision exhibitor services",
                "Arrange power, connectivity, lead capture, and stand services each exhibitor has ordered.", "Exhibitor Coordinator", Priority.HIGH),
            task("staff-the-show-floor", "Staff the show floor",
                "Roster visitor-facing staff across the floor and brief them on wayfinding and escalation.", "Exhibitor Coordinator", Priority.MEDIUM)
        )),
        Map.entry(EventCapability.HOSPITALITY_AND_TRAVEL, List.of(
            task("approve-hospitality-plan", "Approve the hospitality plan",
                "Confirm service moments, menus, service levels, and guest experience expectations.", "Catering Manager", Priority.HIGH),
            task("confirm-dietary-needs", "Confirm dietary and accessibility needs",
                "Collect and communicate allergies, dietary choices, and accessible service requirements.", "Catering Manager", Priority.HIGH),
            task("define-movement-plan", "Define the delegate movement plan",
                "Map arrivals, departures, transfers, routes, accessibility, and exception handling.", "Logistics Coordinator", Priority.HIGH),
            task("confirm-travel-scope", "Confirm travel and accommodation scope",
                "Identify who is covered, room-block rules, booking ownership, and support boundaries.", "Logistics Coordinator", Priority.HIGH)
        )),
        Map.entry(EventCapability.MARKETING_AND_COMMS, List.of(
            task("approve-event-identity", "Approve the event identity application",
                "Confirm how the approved brand is applied across physical and digital touchpoints.", "Brand Manager", Priority.MEDIUM),
            task("approve-signage-plan", "Approve the signage and wayfinding plan",
                "Confirm messages, locations, accessibility, production quantities, and installation ownership.", "Brand Manager", Priority.MEDIUM),
            task("define-communications-plan", "Define the communications plan",
                "Set audiences, messages, channels, owners, approvals, and publication timing.", "Communications Manager", Priority.HIGH),
            task("approve-content-calendar", "Approve the content and media calendar",
                "Coordinate campaign, PR, speaker, event-day, and post-event communications.", "Communications Manager", Priority.MEDIUM),
            task("define-demo-scope", "Define what the demo must prove",
                "Agree the product story the live demonstration has to land, and the failure modes that would undermine it.", "Product Manager", Priority.HIGH),
            task("build-demo-environment", "Build and harden the demo environment",
                "Stand up the demo build, its data, and its fallback path so a failure on the day is recoverable.", "Product Manager", Priority.CRITICAL),
            task("rehearse-demo", "Rehearse the demo end to end",
                "Run the demonstration in the room, on the real stack, with the presenter who will deliver it.", "Product Manager", Priority.HIGH),
            task("define-media-strategy", "Define the media and analyst strategy",
                "Decide which outlets and analysts matter, what they are being told, and what is off the record.", "PR Manager", Priority.HIGH),
            task("prepare-press-materials", "Prepare and approve press materials",
                "Produce the press pack and approve every product claim in it with the people accountable for the claim.", "PR Manager", Priority.HIGH),
            task("manage-media-attendance", "Manage media attendance and access",
                "Accredit attending media, set their access and interview windows, and staff them on the day.", "PR Manager", Priority.MEDIUM),
            task("agree-key-messages", "Agree the key messages",
                "Fix the messages the spokesperson will hold to, and the questions they will not answer.", "Communications Manager", Priority.HIGH),
            task("run-media-training", "Run the media training",
                "Put the spokesperson through hostile and technical questioning before they face real media.", "Communications Manager", Priority.HIGH),
            task("prepare-holding-lines", "Prepare holding lines",
                "Write the holding responses for the scenarios the briefing could credibly turn into.", "Communications Manager", Priority.MEDIUM)
        )),
        Map.entry(EventCapability.RISK_AND_COMPLIANCE, List.of(
            task("maintain-event-risk-assessment", "Maintain the event risk assessment",
                "Identify, assign, review, and escalate delivery and live-event risks.", "Risk Manager", Priority.HIGH),
            task("confirm-accessibility-compliance", "Confirm accessibility and compliance requirements",
                "Translate legal, client, venue, and audience obligations into delivery controls.", "Risk Manager", Priority.HIGH),
            task("approve-emergency-plan", "Approve emergency and incident plans",
                "Confirm command, communication, medical, evacuation, and incident-reporting arrangements.", "Risk Manager", Priority.CRITICAL)
        )),
        Map.entry(EventCapability.TEAM_AND_DELIVERY, List.of(
            task("define-crew-plan", "Define the on-site crew plan",
                "Set the roles, headcount, and shift pattern the event needs to run.", "Operations Manager", Priority.HIGH),
            task("confirm-shift-cover", "Confirm shift cover and call times",
                "Assign named people to shifts, confirm call times, and cover breaks and contingency.", "Operations Manager", Priority.HIGH),
            task("brief-the-team", "Brief the on-site team",
                "Run the briefing so every crew member knows their role, escalation path, and safety duties.", "Operations Manager", Priority.MEDIUM),
            task("settle-supplier-accounts", "Settle supplier accounts",
                "Reconcile every supplier's final invoice against what was contracted and delivered, and close the account.", "Commercial Lead", Priority.HIGH),
            task("reconcile-final-spend", "Reconcile final spend to budget",
                "Agree final actuals against the approved budget and explain each material variance.", "Commercial Lead", Priority.HIGH),
            task("run-event-debrief", "Run the event debrief",
                "Capture what worked, what did not, and what the next event should do differently, with the team and the client.", "Event Lead", Priority.MEDIUM),
            task("report-against-objectives", "Report performance against objectives",
                "Measure the event against the objectives and KPIs the concept was approved on, and issue the report.", "Event Lead", Priority.MEDIUM),
            task("close-guest-data", "Close out guest data obligations",
                "Apply the agreed retention or deletion decision to guest and delegate data, and record that it was done.", "Registration Lead", Priority.HIGH)
        ))
    );

    /**
     * Creates a catalog responsibility with explicit provenance. Catalog
     * responsibilities are inferred proposals until a planner reviews them.
     */
    private static TaskDefinition task(
        String slug,
        String title,
        String description,
        String ownerRole,
        Priority priority
    ) {
        return new TaskDefinition(slug, title, description, ownerRole, priority, "INFERRED");
    }

    private static RiskTemplate risk(String slug, String text, Priority likelihood,
        Priority impact, String mitigation, List<String> linkedSlugs) {
        return new RiskTemplate(slug, text, likelihood, impact, mitigation, linkedSlugs);
    }

    /**
     * Creates a catalog entry only for a capability that can be contracted from
     * an external provider. Internal planner actions must never use this helper.
     */
    private static EventCatalogEntry externalService(
        String slug, EventCapability capability, String displayName,
        ServiceCategory category, Priority priority,
        ServiceTiming timing, String ownerRole,
        String riskIfMissing, List<String> dependsOn) {
        return new EventCatalogEntry(slug, capability, displayName, category, priority, timing,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            ownerRole, riskIfMissing, dependsOn);
    }


    private List<RiskTemplate> riskExtras(String subtypeName) {
        if (subtypeName == null) return List.of();
        return switch (subtypeName) {
            case "PRODUCT_LAUNCH" -> List.of(
                risk("product-demo-failure", "Product demo fails during live presentation",
                    Priority.MEDIUM, Priority.HIGH,
                    "Use tested staging environment, backup demo video, backup screenshots",
                    List.of("product-demo-station")),
                risk("media-misrepresentation", "Media misrepresents product claims",
                    Priority.LOW, Priority.MEDIUM,
                    "Provide approved media sheet; avoid unsupported outcome claims",
                    List.of("media-press-pack")),
                risk("low-qualified-leads", "Low volume of qualified leads from launch",
                    Priority.MEDIUM, Priority.HIGH,
                    "Pre-screen invitees; align lead capture with sales scoring",
                    List.of("lead-capture-pipeline")),
                risk("compliance-data-exposure-in-demo",
                    "Sensitive data appears in demo",
                    Priority.LOW, Priority.HIGH,
                    "Use fictional data only; compliance review 72h before event",
                    List.of("product-demo-station"))
            );
            case "BOARD_MEETING" -> List.of(
                risk("confidentiality-breach", "Confidential information leaks",
                    Priority.LOW, Priority.HIGH,
                    "NDAs in place; restrict materials to verified directors",
                    List.of("confidentiality-controls", "board-pack-distribution")),
                risk("board-pack-distribution-failure",
                    "Board pack not distributed in time",
                    Priority.LOW, Priority.MEDIUM,
                    "Distribute 7 days ahead; require read receipts",
                    List.of("board-pack-distribution")),
                risk("quorum-not-met", "Quorum not met for binding decisions",
                    Priority.LOW, Priority.HIGH,
                    "Confirm attendance 48h ahead; allow proxy voting",
                    List.of())
            );
            case "AWARDS_GALA" -> List.of(
                risk("awards-protocol-misorder",
                    "Awards presented in wrong order",
                    Priority.LOW, Priority.HIGH,
                    "Rehearse ceremony flow twice; use scripted MC cards",
                    List.of("awards-protocol")),
                risk("mc-no-show", "MC or host unavailable at event time",
                    Priority.LOW, Priority.HIGH,
                    "Identify and brief a backup MC; pre-record key intros",
                    List.of("mc-host")),
                risk("venue-overrun-cost", "Event overruns venue curfew",
                    Priority.MEDIUM, Priority.HIGH,
                    "Build 30-minute buffer into programme; confirm curfew in contract",
                    List.of("venue"))
            );
            case "INVESTOR_EVENT" -> List.of(
                risk("regulatory-disclosure-gap",
                    "Material information not disclosed before event",
                    Priority.MEDIUM, Priority.CRITICAL,
                    "Legal review all collateral 14 days ahead; pre-file if required",
                    List.of("financial-disclosure")),
                risk("analyst-misinterpretation",
                    "Analysts draw unsupported conclusions",
                    Priority.MEDIUM, Priority.MEDIUM,
                    "Provide fact sheet with approved forward-looking statements",
                    List.of("ir-collateral"))
            );
            case "CORPORATE_CONFERENCE" -> List.of(
                risk("session-overlap-failure",
                    "Concurrent sessions cannibalise attendance",
                    Priority.MEDIUM, Priority.MEDIUM,
                    "Stagger high-interest sessions; use polling to gauge demand",
                    List.of("session-programme-design")),
                risk("low-delegate-engagement",
                    "Delegates skip sessions or leave early",
                    Priority.MEDIUM, Priority.MEDIUM,
                    "Design interactive elements; live polling; networking incentives",
                    List.of())
            );
            case "TRADE_SHOW_EXPO" -> List.of(
                risk("exhibitor-withdrawal",
                    "Key exhibitor cancels after floor plan finalised",
                    Priority.LOW, Priority.HIGH,
                    "Keep waitlist of backup exhibitors; flexible booth partitions",
                    List.of("exhibitor-management")),
                risk("stand-build-delay", "Stands not ready by opening",
                    Priority.MEDIUM, Priority.HIGH,
                    "Require build completion 2h before doors open; assign stand inspectors",
                    List.of("stand-build"))
            );
            default -> List.of();
        };
    }

}
