package org.i19n.eventorch.modules.event.planning.application.extraction.catalog.corporate;

import org.i19n.eventorch.modules.event.planning.application.CostCategoryDefaults;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventPlanningCatalog;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.RiskTemplate;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.ResponsibilityDefinition;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.ServiceDefinition;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.WorkstreamDefinition;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.WorkstreamTemplate;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;
import org.i19n.eventorch.modules.event.planning.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceCategory;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming;
import lombok.extern.slf4j.Slf4j;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

/**
 * Supplies the deterministic corporate-event planning taxonomy. Workstreams
 * are neutral lanes; responsibilities and external services remain separate.
 */
@Component
@Slf4j
public class CorporateEventCatalog implements EventPlanningCatalog {

    private static final List<EventCatalogEntry> SHARED_BASELINE = List.of(
        new EventCatalogEntry("venue", "venue-and-space", "Venue Hire",
            ServiceCategory.VENUE_AND_SPACE, Priority.CRITICAL, ServiceTiming.HYBRID,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Venue Manager", "No venue = no event", List.of(),
            5, 90),
        new EventCatalogEntry("catering", "catering-and-hospitality", "Catering Service",
            ServiceCategory.CATERING_AND_HOSPITALITY, Priority.HIGH, ServiceTiming.EVENT_DAY,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Catering Manager", "Attendees without catering may be dissatisfied",
            List.of("registration"),
            3, 2),
        new EventCatalogEntry("registration", "registration-and-delegates", "Managed Registration",
            ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Registration Lead", "Cannot track attendance without registration",
            List.of(),
            10, 14),
        new EventCatalogEntry("av-production", "av-production-and-tech", "AV Production",
            ServiceCategory.AV_AND_PRODUCTION, Priority.HIGH, ServiceTiming.HYBRID,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "AV Manager", "Poor AV can derail presentations",
            List.of("venue"),
            4, 7),
        new EventCatalogEntry("branding-signage", "branding-print-signage", "Branding, Print & Signage Production",
            ServiceCategory.BRANDING_AND_SIGNAGE, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Brand Manager", "Poor branding undermines professional image",
            List.of("venue"),
            7, 21),
        new EventCatalogEntry("event-tech", "av-production-and-tech", "Event Technology Platform",
            ServiceCategory.EVENT_TECHNOLOGY, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Event Tech Lead", "Registration / app / polling without infrastructure",
            List.of("registration"),
            5, 14),
        new EventCatalogEntry("communications", "communications-and-marketing", "Event Communications Agency",
            ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.MEDIUM, ServiceTiming.HYBRID,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Communications Manager", "Without comms, audience does not show up",
            List.of("registration"),
            8, 7),
        new EventCatalogEntry("insurance-compliance", "risk-compliance-sustainability",
            "Event Insurance & Compliance Advisory",
            ServiceCategory.LEGAL_COMPLIANCE_AND_INSURANCE, Priority.HIGH, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Risk Manager", "Uninsured events carry financial risk",
            List.of("venue"),
            3, 30),
        new EventCatalogEntry("event-programme-management", "programme-and-content",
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
     * The whole vocabulary this event subtype may draw on.
     *
     * <p>Every service is offered, none is automatic. Which of them the event
     * actually needs is decided once, by the budget estimate, from the
     * Understanding (ADR-019) — this catalog states what is possible, not what
     * is chosen.
     */
    @Override
    public List<WorkstreamDefinition> workstreams(String subtypeName) {
        List<EventCatalogEntry> entries = new ArrayList<>(SHARED_BASELINE);
        entries.addAll(CONDITIONAL_ENTRIES);
        entries.addAll(EXTENDED_ENTRIES);
        return toWorkstreamDefinitions(subtypeName, entries);
    }

    /**
     * Groups flat provider services beneath the thirteen workstream templates.
     *
     * <p>{@code subtypeName} is accepted and ignored. The lane set is the same
     * for every corporate event by design — see {@link #EXTENDED_ENTRIES} — and
     * the parameter survives only because the {@code EventPlanningCatalog}
     * interface is shared with other event types that may still vary by
     * subtype. Nothing here should start reading it again.
     */
    private List<WorkstreamDefinition> toWorkstreamDefinitions(String subtypeName, List<EventCatalogEntry> entries) {
        Map<String, List<EventCatalogEntry>> byWorkstream = entries.stream()
            .collect(Collectors.groupingBy(EventCatalogEntry::workstreamSlug));
        List<WorkstreamTemplate> templates = List.copyOf(SHARED_WORKSTREAMS);
        return templates.stream()
            .map(ws -> new WorkstreamDefinition(
                ws.slug(), ws.displayName(), ws.description(),
                ws.defaultOwnerRole(), ws.defaultPriority(), ws.costCategoryCode(),
                responsibilitiesFor(ws.slug()),
                byWorkstream.getOrDefault(ws.slug(), List.of()).stream()
                    .map(CorporateEventCatalog::toServiceDefinition)
                    .toList()
            ))
            .toList();
    }

    /**
     * Returns internal accountabilities for a workstream without turning them
     * into supplier-facing service requirements.
     */
    /**
     * The responsibilities a lane carries, or none when the catalog does not
     * define any for it.
     *
     * <p>The empty default is the mechanism that let ten subtype lanes ship as
     * labels with a lead role and no accountable work: nothing failed, the lane
     * simply generated with "0 responsibilities" beside fully-formed lanes and
     * read as a duplicate. It stays lenient — a missing entry must not break
     * plan generation for a whole event subtype — but it is no longer silent,
     * so the next lane added without responsibilities announces itself instead
     * of reaching a planner's Master Plan first.
     */
    private static List<ResponsibilityDefinition> responsibilitiesFor(String workstreamSlug) {
        List<ResponsibilityDefinition> defined = RESPONSIBILITIES_BY_WORKSTREAM.get(workstreamSlug);
        if (defined == null || defined.isEmpty()) {
            log.warn("Catalog workstream \"{}\" has no responsibilities defined — it will generate "
                + "as a lane with no accountable work. Add them to RESPONSIBILITIES_BY_WORKSTREAM.",
                workstreamSlug);
            return List.of();
        }
        return defined;
    }

    private static ServiceDefinition toServiceDefinition(EventCatalogEntry e) {
        return new ServiceDefinition(
            e.slug(), e.displayName(), e.category(),
            e.defaultPriority(), e.defaultTiming(), e.defaultStatus(),
            e.requiredPhase(), e.defaultOwnerRole(), e.riskIfMissing(),
            e.dependsOnSlugs(), e.durationDays(), e.finishByOffsetDays()
        );
    }

    private static List<WorkstreamTemplate> SHARED_WORKSTREAMS;

    private static final EventCatalogEntry ACCOMMODATION = new EventCatalogEntry(
        "accommodation", "travel-accommodation-transport", "Hotel Accommodation",
        ServiceCategory.ACCOMMODATION, Priority.MEDIUM, ServiceTiming.HYBRID,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Logistics Coordinator", "Overnight delegates without rooms",
        List.of("registration"));

    private static final EventCatalogEntry TRANSPORT = new EventCatalogEntry(
        "transport-logistics", "travel-accommodation-transport", "Ground Transport Provider",
        ServiceCategory.TRANSPORT_AND_LOGISTICS, Priority.MEDIUM, ServiceTiming.HYBRID,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Logistics Coordinator", "Delegates struggle with venue access",
        List.of("venue"));

    private static final EventCatalogEntry SECURITY = new EventCatalogEntry(
        "security", "risk-compliance-sustainability", "Event Security & Access Control",
        ServiceCategory.SECURITY_AND_ACCESS_CONTROL, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Security Manager", "Safety incident or unauthorised access",
        List.of("venue"));

    private static final EventCatalogEntry PHOTOGRAPHY = new EventCatalogEntry(
        "photography-videography", "communications-and-marketing",
        "Photography & Videography Production",
        ServiceCategory.MEDIA_PHOTO_VIDEO, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Communications Manager", "Missed content capture opportunity",
        List.of("av-production"));

    private static final EventCatalogEntry SPEAKER_MGMT = new EventCatalogEntry(
        "speaker-management", "programme-and-content", "Speaker Bureau & Management",
        ServiceCategory.SPEAKER_MANAGEMENT, Priority.HIGH, ServiceTiming.HYBRID,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Content Director", "Speakers unprepared or unsupported",
        List.of("av-production"));

    private static final EventCatalogEntry SUSTAINABILITY = new EventCatalogEntry(
        "sustainability-reporting", "risk-compliance-sustainability",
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
        externalService("trophy-fabrication", "programme-and-content", "Trophy Fabrication",
            ServiceCategory.AWARDS_AND_ENTERTAINMENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
            "Ceremony Director", "Trophies not ready by ceremony", List.of()),
        externalService("mc-host", "programme-and-content", "MC / Host",
            ServiceCategory.AWARDS_AND_ENTERTAINMENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Stage Manager", "Run of show drifts without a host", List.of("av-production")),
        externalService("entertainment-production", "programme-and-content", "Entertainment Production",
            ServiceCategory.AWARDS_AND_ENTERTAINMENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Entertainment Producer", "Entertainment segment fails", List.of("av-production")),
        externalService("evening-entertainment", "programme-and-content", "Evening Entertainment",
            ServiceCategory.AWARDS_AND_ENTERTAINMENT, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
            "Event Coordinator", "The evening ends without a memorable close",
            List.of("av-production")),
        externalService("group-facilitation", "programme-and-content", "Group Facilitation",
            ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Facilitator", "Conversations lack structure and outcomes", List.of()),
        externalService("team-building-activities", "programme-and-content",
            "Team-building Activity Provider",
            ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Facilitator", "The day feels like a regular workday", List.of("venue")),
        externalService("networking-facilitation", "programme-and-content", "Networking Facilitator",
            ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Event Host", "Guests cluster in existing cliques", List.of()),
        externalService("strategy-facilitation", "programme-and-content", "Strategy Facilitation",
            ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Strategy Director", "The session drifts without a facilitator", List.of()),
        externalService("wellness-activities", "programme-and-content", "Wellness Activity Provider",
            ServiceCategory.OTHER, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
            "Wellness Coordinator", "A retreat feels like a meeting, not a reset", List.of()),
        externalService("training-facilitator", "programme-and-content", "Training Facilitator",
            ServiceCategory.SPEAKER_MANAGEMENT, Priority.HIGH, ServiceTiming.HYBRID,
            "Training Lead", "Facilitator no-show or under-prepared", List.of()),
        externalService("assessment-certification", "programme-and-content",
            "Assessment & Certification Provider",
            ServiceCategory.PROGRAMME_AND_CONTENT, Priority.MEDIUM, ServiceTiming.POST_EVENT,
            "Learning Designer", "No proof of learning outcomes", List.of()),
        externalService("product-demo-station", "programme-and-content",
            "Product Demo Experience Production",
            ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Product Manager", "A failed demo undermines the announcement",
            List.of("av-production", "venue")),

        // ── Venue & Site Operations ──────────────────────────────────────────
        externalService("floor-plan-design", "venue-and-space", "Exhibition Floor Plan Design",
            ServiceCategory.VENUE_AND_SPACE, Priority.HIGH, ServiceTiming.PRE_EVENT,
            "Floor Plan Designer", "Poor visitor flow", List.of("venue")),
        externalService("stand-build", "venue-and-space", "Stand Build Contractor",
            ServiceCategory.OTHER, Priority.HIGH, ServiceTiming.PRE_EVENT,
            "Stand Build Lead", "Stands not ready by open", List.of("floor-plan-design")),

        // ── Production & Event Technology ────────────────────────────────────
        externalService("breakout-rooms", "av-production-and-tech", "Breakout Room Production",
            ServiceCategory.AV_AND_PRODUCTION, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "AV Manager", "Breakout sessions fail without room tech",
            List.of("av-production", "venue")),
        externalService("internal-streaming", "av-production-and-tech", "Managed Internal Streaming",
            ServiceCategory.EVENT_TECHNOLOGY, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "AV Manager", "Remote staff excluded", List.of("event-tech")),
        externalService("voting-mechanism", "av-production-and-tech", "Electronic Voting Platform",
            ServiceCategory.EVENT_TECHNOLOGY, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Company Secretary", "Resolutions fail without valid voting", List.of("registration")),
        externalService("lead-scanners", "av-production-and-tech", "Lead Scanner Hire",
            ServiceCategory.EVENT_TECHNOLOGY, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
            "Event Tech Lead", "Exhibitors cannot capture leads", List.of("event-tech")),

        // ── Guest & Registration Operations ──────────────────────────────────
        externalService("visitor-mgmt", "registration-and-delegates", "Visitor Services Staffing",
            ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT, Priority.HIGH,
            ServiceTiming.EVENT_DAY, "Visitor Services Lead", "Long queues at entry",
            List.of("registration")),
        externalService("assessment-stations", "registration-and-delegates",
            "Assessment Station Provider",
            ServiceCategory.OTHER, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Talent Acquisition Lead", "No structured candidate evaluation",
            List.of("registration")),

        // ── Branding, Print & Signage ────────────────────────────────────────
        externalService("delegate-packs", "branding-print-signage", "Delegate Pack Production",
            ServiceCategory.BRANDING_AND_SIGNAGE, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
            "Brand Manager", "Delegates lack essential event information",
            List.of("branding-signage")),
        externalService("gift-curation", "branding-print-signage", "Gift Sourcing & Fulfilment",
            ServiceCategory.BRANDING_AND_SIGNAGE, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
            "Brand Manager", "Generic gifts undermine the gesture", List.of("branding-signage")),
        externalService("name-badges", "branding-print-signage", "Name Badge Production",
            ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT, Priority.MEDIUM,
            ServiceTiming.PRE_EVENT, "Registration Lead", "Guests cannot identify each other",
            List.of("registration")),
        externalService("training-materials", "branding-print-signage",
            "Training Material Production",
            ServiceCategory.BRANDING_AND_SIGNAGE, Priority.HIGH, ServiceTiming.PRE_EVENT,
            "Learning Designer", "Delegates have no reference materials",
            List.of("branding-signage")),

        // ── Communications, Marketing & Media ────────────────────────────────
        externalService("reveal-film", "communications-and-marketing", "Reveal Film Production",
            ServiceCategory.MEDIA_PHOTO_VIDEO, Priority.HIGH, ServiceTiming.PRE_EVENT,
            "Marketing Lead", "Missing the centrepiece moment", List.of("av-production")),
        externalService("spokesperson-prep", "communications-and-marketing",
            "Spokesperson Media Training",
            ServiceCategory.SPEAKER_MANAGEMENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
            "Communications Manager", "Spokesperson off-message or unready", List.of()),

        // ── Catering & Hospitality ───────────────────────────────────────────
        externalService("private-dining", "catering-and-hospitality", "Private Dining Service",
            ServiceCategory.CATERING_AND_HOSPITALITY, Priority.HIGH, ServiceTiming.EVENT_DAY,
            "Catering Manager", "Executive dining undermines the occasion", List.of("catering"))
    );

    static {
        SHARED_WORKSTREAMS = List.of(
            ws("venue-and-space", "Venue & Site Operations",
                "Plan the venue, spaces, access, setup, and site operations", "Venue Manager", Priority.HIGH,
                CostCategoryDefaults.VENUE_AND_PRODUCTION),
            ws("programme-and-content", "Programme & Content",
                "Shape the programme, speakers, content, and rehearsal plan", "Content Director", Priority.HIGH,
                CostCategoryDefaults.PROGRAMME_AND_EXPERIENCE),
            ws("registration-and-delegates", "Guest & Registration Operations",
                "Plan registration, guest data, arrivals, and the delegate journey", "Registration Lead", Priority.MEDIUM,
                CostCategoryDefaults.GUEST_MANAGEMENT),
            ws("catering-and-hospitality", "Catering & Hospitality",
                "Plan food, beverage, hospitality, and guest requirements", "Catering Manager", Priority.MEDIUM,
                CostCategoryDefaults.HOSPITALITY_AND_TRAVEL),
            ws("av-production-and-tech", "Production & Event Technology",
                "Plan audio-visual, staging, broadcast, and event technology", "AV Manager", Priority.HIGH,
                CostCategoryDefaults.VENUE_AND_PRODUCTION),
            ws("branding-print-signage", "Branding, Print & Signage",
                "Plan event identity, wayfinding, print, and signage", "Brand Manager", Priority.MEDIUM,
                CostCategoryDefaults.MARKETING_AND_COMMS),
            ws("communications-and-marketing", "Communications, Marketing & Media",
                "Plan audience communications, campaigns, PR, and content capture", "Communications Manager", Priority.MEDIUM,
                CostCategoryDefaults.MARKETING_AND_COMMS),
            ws("travel-accommodation-transport", "Transport, Travel & Accommodation",
                "Plan delegate movement, travel, room blocks, and transfers", "Logistics Coordinator", Priority.MEDIUM,
                CostCategoryDefaults.HOSPITALITY_AND_TRAVEL),
            ws("risk-compliance-sustainability", "Safety, Accessibility & Compliance",
                "Manage event risk, safety, accessibility, insurance, and sustainability", "Risk Manager", Priority.HIGH,
                CostCategoryDefaults.RISK_AND_COMPLIANCE),
            ws("commercial-supplier-management", "Commercial & Supplier Management",
                "Own procurement, quotation, contracting, and supplier decisions", "Commercial Lead", Priority.HIGH,
                CostCategoryDefaults.COMMERCIAL_AND_PROCUREMENT),
            ws("stakeholder-governance", "Stakeholder Governance",
                "Own decision rights, stakeholder alignment, approvals, and escalation", "Event Lead", Priority.HIGH,
                CostCategoryDefaults.EVENT_DEFINITION),
            // Crew & Staffing closes the one gap the chart of accounts exposed:
            // Team & Delivery held real budget with no lane able to spend it. It is
            // an internal lane by design — the catalog defines no external service
            // for it, because crew cost is usually the event team's own people
            // rather than a purchased capability. Its budget therefore sits as an
            // undecomposed planning package until a planner breaks it down.
            ws("crew-and-staffing", "Crew & Staffing",
                "Plan the on-site team, crew roles, shift cover, and briefing", "Operations Manager", Priority.HIGH,
                CostCategoryDefaults.TEAM_AND_DELIVERY),
            // Closeout is one of the five stages, but until now nothing in the
            // catalog generated the work it consists of. CloseoutChecklistEvaluator
            // gates the stage — invoices settled, tasks complete, spend within
            // allocation — while no lane ever owned settling those invoices,
            // running the debrief, or deciding what happens to guest data. A gate
            // over work that was never planned is a gate nobody can pass on
            // purpose, so the work needs a lane like every other stage's does.
            ws("closeout-and-reconciliation", "Closeout & Reconciliation",
                "Settle suppliers, reconcile final spend, debrief, and close the event record",
                "Commercial Lead", Priority.HIGH,
                CostCategoryDefaults.COMMERCIAL_AND_PROCUREMENT)
        );
    }

    private static final Map<String, List<ResponsibilityDefinition>> RESPONSIBILITIES_BY_WORKSTREAM = Map.ofEntries(
        Map.entry("venue-and-space", List.of(
            responsibility("define-venue-brief", "Define the venue brief",
                "Confirm capacity, location, access, space, and operational requirements.", "Venue Manager", Priority.HIGH),
            responsibility("approve-space-plan", "Approve the space and guest-flow plan",
                "Confirm how guests, teams, equipment, and programme activity move through the site.", "Venue Manager", Priority.HIGH),
            responsibility("coordinate-site-access", "Coordinate site access and setup",
                "Align access windows, loading, setup, handover, and venue operating rules.", "Venue Manager", Priority.MEDIUM)
        )),
        Map.entry("programme-and-content", List.of(
            responsibility("build-event-programme", "Build and maintain the event programme",
                "Turn the approved concept into a timed programme with clear content ownership.", "Content Director", Priority.HIGH),
            responsibility("coordinate-speakers-content", "Coordinate speakers and content owners",
                "Track briefs, submissions, reviews, permissions, and readiness for every contributor.", "Content Director", Priority.HIGH),
            responsibility("approve-rehearsal-plan", "Approve the rehearsal plan",
                "Define who rehearses what, where, and when before the live event.", "Content Director", Priority.MEDIUM)
        )),
        Map.entry("registration-and-delegates", List.of(
            responsibility("define-guest-journey", "Define the guest journey",
                "Plan invitations, registration, arrival, check-in, support, and departure.", "Registration Lead", Priority.HIGH),
            responsibility("govern-registration-data", "Govern registration and guest data",
                "Confirm required data, consent, access, retention, and reporting rules.", "Registration Lead", Priority.HIGH),
            responsibility("approve-onsite-flow", "Approve the onsite registration flow",
                "Confirm desks, staffing, queues, credentials, exceptions, and escalation.", "Registration Lead", Priority.MEDIUM)
        )),
        Map.entry("catering-and-hospitality", List.of(
            responsibility("approve-hospitality-plan", "Approve the hospitality plan",
                "Confirm service moments, menus, service levels, and guest experience expectations.", "Catering Manager", Priority.HIGH),
            responsibility("confirm-dietary-needs", "Confirm dietary and accessibility needs",
                "Collect and communicate allergies, dietary choices, and accessible service requirements.", "Catering Manager", Priority.HIGH)
        )),
        Map.entry("av-production-and-tech", List.of(
            responsibility("define-production-requirements", "Define production and technology requirements",
                "Translate the programme and experience into staging, AV, broadcast, network, and platform needs.", "AV Manager", Priority.HIGH),
            responsibility("approve-technical-plan", "Approve the technical production plan",
                "Confirm system design, responsibilities, tests, backups, and show-day support.", "AV Manager", Priority.HIGH)
        )),
        Map.entry("branding-print-signage", List.of(
            responsibility("approve-event-identity", "Approve the event identity application",
                "Confirm how the approved brand is applied across physical and digital touchpoints.", "Brand Manager", Priority.MEDIUM),
            responsibility("approve-signage-plan", "Approve the signage and wayfinding plan",
                "Confirm messages, locations, accessibility, production quantities, and installation ownership.", "Brand Manager", Priority.MEDIUM)
        )),
        Map.entry("communications-and-marketing", List.of(
            responsibility("define-communications-plan", "Define the communications plan",
                "Set audiences, messages, channels, owners, approvals, and publication timing.", "Communications Manager", Priority.HIGH),
            responsibility("approve-content-calendar", "Approve the content and media calendar",
                "Coordinate campaign, PR, speaker, event-day, and post-event communications.", "Communications Manager", Priority.MEDIUM)
        )),
        Map.entry("travel-accommodation-transport", List.of(
            responsibility("define-movement-plan", "Define the delegate movement plan",
                "Map arrivals, departures, transfers, routes, accessibility, and exception handling.", "Logistics Coordinator", Priority.HIGH),
            responsibility("confirm-travel-scope", "Confirm travel and accommodation scope",
                "Identify who is covered, room-block rules, booking ownership, and support boundaries.", "Logistics Coordinator", Priority.HIGH)
        )),
        Map.entry("risk-compliance-sustainability", List.of(
            responsibility("maintain-event-risk-assessment", "Maintain the event risk assessment",
                "Identify, assign, review, and escalate delivery and live-event risks.", "Risk Manager", Priority.HIGH),
            responsibility("confirm-accessibility-compliance", "Confirm accessibility and compliance requirements",
                "Translate legal, client, venue, and audience obligations into delivery controls.", "Risk Manager", Priority.HIGH),
            responsibility("approve-emergency-plan", "Approve emergency and incident plans",
                "Confirm command, communication, medical, evacuation, and incident-reporting arrangements.", "Risk Manager", Priority.CRITICAL)
        )),
        Map.entry("commercial-supplier-management", List.of(
            responsibility("define-procurement-plan", "Define the procurement plan",
                "Identify what must be sourced, decision criteria, approval limits, and required dates.", "Commercial Lead", Priority.HIGH),
            responsibility("manage-quote-evaluation", "Manage quotation and supplier evaluation",
                "Coordinate comparable proposals, due diligence, recommendations, and decisions.", "Commercial Lead", Priority.HIGH),
            responsibility("govern-contract-decisions", "Govern contract and commercial decisions",
                "Track approvals, commitments, changes, and commercial exposure without treating finance work as a service.", "Commercial Lead", Priority.HIGH)
        )),
        Map.entry("stakeholder-governance", List.of(
            responsibility("maintain-stakeholder-map", "Maintain the stakeholder map",
                "Identify decision makers, contributors, consultees, and communication needs.", "Event Lead", Priority.HIGH),
            responsibility("define-decision-rights", "Define decision rights and escalation",
                "Make ownership, approval authority, consultation, and escalation paths explicit.", "Event Lead", Priority.HIGH),
            responsibility("manage-approval-cadence", "Manage the approval and governance cadence",
                "Schedule decisions, circulate evidence, record outcomes, and follow through on actions.", "Event Lead", Priority.HIGH)
        )),
        Map.entry("crew-and-staffing", List.of(
            responsibility("define-crew-plan", "Define the on-site crew plan",
                "Set the roles, headcount, and shift pattern the event needs to run.", "Operations Manager", Priority.HIGH),
            responsibility("confirm-shift-cover", "Confirm shift cover and call times",
                "Assign named people to shifts, confirm call times, and cover breaks and contingency.", "Operations Manager", Priority.HIGH),
            responsibility("brief-the-team", "Brief the on-site team",
                "Run the briefing so every crew member knows their role, escalation path, and safety duties.", "Operations Manager", Priority.MEDIUM)
        )),

        Map.entry("closeout-and-reconciliation", List.of(
            responsibility("settle-supplier-accounts", "Settle supplier accounts",
                "Reconcile every supplier's final invoice against what was contracted and delivered, and close the account.", "Commercial Lead", Priority.HIGH),
            responsibility("reconcile-final-spend", "Reconcile final spend to budget",
                "Agree final actuals against the approved budget and explain each material variance.", "Commercial Lead", Priority.HIGH),
            responsibility("run-event-debrief", "Run the event debrief",
                "Capture what worked, what did not, and what the next event should do differently, with the team and the client.", "Event Lead", Priority.MEDIUM),
            responsibility("report-against-objectives", "Report performance against objectives",
                "Measure the event against the objectives and KPIs the concept was approved on, and issue the report.", "Event Lead", Priority.MEDIUM),
            responsibility("close-guest-data", "Close out guest data obligations",
                "Apply the agreed retention or deletion decision to guest and delegate data, and record that it was done.", "Registration Lead", Priority.HIGH)
        )),

        // ── Subtype lanes (see workstreamExtras) ────────────────────────────
        //
        // These are added on top of the twelve base lanes for a given event
        // subtype, and several of them sit next to a base lane covering
        // adjacent ground -- "Media & PR" beside "Communications, Marketing &
        // Media", "Product Demo Production" beside "Production & Event
        // Technology". Their responsibilities are what state the boundary: a
        // lane with none is a label with a lead role attached, which reads to a
        // planner as a duplicate of the fully-formed lane beside it rather than
        // as a distinct accountability. Every lane the catalog can emit needs
        // its own, or it should not be a separate lane at all.
        Map.entry("product-demo-messaging", List.of(
            responsibility("define-demo-scope", "Define what the demo must prove",
                "Agree the product story the live demonstration has to land, and the failure modes that would undermine it.", "Product Manager", Priority.HIGH),
            responsibility("build-demo-environment", "Build and harden the demo environment",
                "Stand up the demo build, its data, and its fallback path so a failure on the day is recoverable.", "Product Manager", Priority.CRITICAL),
            responsibility("rehearse-demo", "Rehearse the demo end to end",
                "Run the demonstration in the room, on the real stack, with the presenter who will deliver it.", "Product Manager", Priority.HIGH)
        )),
        Map.entry("media-pr", List.of(
            responsibility("define-media-strategy", "Define the media and analyst strategy",
                "Decide which outlets and analysts matter, what they are being told, and what is off the record.", "PR Manager", Priority.HIGH),
            responsibility("prepare-press-materials", "Prepare and approve press materials",
                "Produce the press pack and approve every product claim in it with the people accountable for the claim.", "PR Manager", Priority.HIGH),
            responsibility("manage-media-attendance", "Manage media attendance and access",
                "Accredit attending media, set their access and interview windows, and staff them on the day.", "PR Manager", Priority.MEDIUM)
        )),
        Map.entry("awards-protocol", List.of(
            responsibility("commission-trophies", "Commission the trophies and awards",
                "Specify, order, and proof the physical awards against the ceremony's timeline.", "Ceremony Director", Priority.HIGH),
            responsibility("define-ceremony-protocol", "Define the ceremony protocol",
                "Set the running order, presenter pairings, citation wording, and stage choreography.", "Ceremony Director", Priority.HIGH),
            responsibility("secure-winner-confidentiality", "Secure winner confidentiality",
                "Control who knows the results before announcement, and how the embargo holds until then.", "Ceremony Director", Priority.MEDIUM)
        )),
        Map.entry("entertainment-stage", List.of(
            responsibility("book-hosts-and-acts", "Book the host and entertainment",
                "Contract the host and acts, confirm their technical riders, and align them to the running order.", "Stage Manager", Priority.HIGH),
            responsibility("plan-stage-production", "Plan the stage production",
                "Agree the staging, sound, and lighting the performance needs, and who supplies each part.", "Stage Manager", Priority.HIGH),
            responsibility("run-stage-rehearsals", "Run stage rehearsals",
                "Rehearse transitions, cues, and changeovers with the crew who will call them live.", "Stage Manager", Priority.MEDIUM)
        )),
        Map.entry("governance-voting", List.of(
            responsibility("select-voting-platform", "Select the voting platform",
                "Choose a platform that satisfies the company's articles and the regulator's evidence requirements.", "Company Secretary", Priority.CRITICAL),
            responsibility("validate-voter-register", "Validate the voter register",
                "Reconcile the share register to voting entitlements before the meeting opens.", "Company Secretary", Priority.CRITICAL),
            responsibility("assure-vote-audit-trail", "Assure the vote audit trail",
                "Confirm results can be independently recounted and evidenced after the meeting.", "Company Secretary", Priority.HIGH)
        )),
        Map.entry("learning-design", List.of(
            responsibility("design-learning-outcomes", "Define the learning outcomes",
                "State what a participant must be able to do afterwards that they could not do before.", "Learning Designer", Priority.HIGH),
            responsibility("produce-course-materials", "Produce the course materials",
                "Author, review, and version the workbooks, slides, and exercises the sessions depend on.", "Learning Designer", Priority.HIGH),
            responsibility("arrange-certification", "Arrange assessment and certification",
                "Set how competence is assessed and how certificates are issued and recorded.", "Learning Designer", Priority.MEDIUM)
        )),
        Map.entry("facilitator-mgmt", List.of(
            responsibility("contract-facilitators", "Contract the facilitators",
                "Secure trainers with the right subject depth and confirm their availability against the schedule.", "Training Lead", Priority.HIGH),
            responsibility("brief-facilitators", "Brief the facilitators",
                "Align every facilitator on outcomes, materials, and the cohort they are teaching.", "Training Lead", Priority.HIGH),
            responsibility("assure-delivery-quality", "Assure delivery quality",
                "Observe delivery, collect participant feedback, and act on it between cohorts.", "Training Lead", Priority.MEDIUM)
        )),
        Map.entry("exhibitor-management", List.of(
            responsibility("onboard-exhibitors", "Onboard the exhibitors",
                "Collect exhibitor requirements, deadlines, and compliance paperwork ahead of build.", "Exhibitor Coordinator", Priority.HIGH),
            responsibility("provision-exhibitor-services", "Provision exhibitor services",
                "Arrange power, connectivity, lead capture, and stand services each exhibitor has ordered.", "Exhibitor Coordinator", Priority.HIGH),
            responsibility("staff-the-show-floor", "Staff the show floor",
                "Roster visitor-facing staff across the floor and brief them on wayfinding and escalation.", "Exhibitor Coordinator", Priority.MEDIUM)
        )),
        Map.entry("booth-floor-plan", List.of(
            responsibility("design-floor-plan", "Design the exhibition floor plan",
                "Lay out stands, aisles, and features against capacity, sightlines, and visitor flow.", "Floor Plan Designer", Priority.HIGH),
            responsibility("approve-stand-builds", "Approve the stand builds",
                "Review each stand design against height, safety, and venue build rules before construction.", "Floor Plan Designer", Priority.HIGH),
            responsibility("schedule-build-and-breakdown", "Schedule build and breakdown",
                "Sequence build, live, and breakdown windows with the venue and the contractors.", "Floor Plan Designer", Priority.MEDIUM)
        )),
        Map.entry("spokesperson-prep", List.of(
            responsibility("agree-key-messages", "Agree the key messages",
                "Fix the messages the spokesperson will hold to, and the questions they will not answer.", "Communications Manager", Priority.HIGH),
            responsibility("run-media-training", "Run the media training",
                "Put the spokesperson through hostile and technical questioning before they face real media.", "Communications Manager", Priority.HIGH),
            responsibility("prepare-holding-lines", "Prepare holding lines",
                "Write the holding responses for the scenarios the briefing could credibly turn into.", "Communications Manager", Priority.MEDIUM)
        ))
    );

    /**
     * Creates a catalog responsibility with explicit provenance. Catalog
     * responsibilities are inferred proposals until a planner reviews them.
     */
    private static ResponsibilityDefinition responsibility(
        String slug,
        String title,
        String description,
        String ownerRole,
        Priority priority
    ) {
        return new ResponsibilityDefinition(slug, title, description, ownerRole, priority, "INFERRED");
    }

    /**
     * Declares one delivery lane and the chart-of-accounts heading it reports
     * under. The cost category is required rather than optional: a lane with no
     * heading is a control account whose money cannot be rolled up, which is the
     * disconnect between the Budget page and the Master Plan that this model
     * exists to remove.
     */
    private static WorkstreamTemplate ws(String slug, String displayName,
                                          String description, String ownerRole, Priority priority,
                                          String costCategoryCode) {
        return new WorkstreamTemplate(slug, displayName, description, ownerRole, priority, costCategoryCode);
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
        String slug, String workstreamSlug, String displayName,
        ServiceCategory category, Priority priority,
        ServiceTiming timing, String ownerRole,
        String riskIfMissing, List<String> dependsOn) {
        return new EventCatalogEntry(slug, workstreamSlug, displayName, category, priority, timing,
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
