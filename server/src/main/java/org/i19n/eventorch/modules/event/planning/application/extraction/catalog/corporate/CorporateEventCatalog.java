package org.i19n.eventorch.modules.event.planning.application.extraction.catalog.corporate;

import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventCatalogEntry;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.EventPlanningCatalog;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.RiskTemplate;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.ServiceCondition;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.ServiceDefinition;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.WorkstreamDefinition;
import org.i19n.eventorch.modules.event.planning.application.extraction.catalog.WorkstreamTemplate;
import org.i19n.eventorch.modules.event.intake.application.extraction.model.CorporateEventNormalization;
import org.i19n.eventorch.modules.event.planning.domain.enums.EventType;
import org.i19n.eventorch.modules.event.planning.domain.enums.PhaseScope;
import org.i19n.eventorch.modules.event.planning.domain.enums.Priority;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceCategory;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceRequirementStatus;
import org.i19n.eventorch.modules.event.planning.domain.enums.ServiceTiming;
import org.springframework.stereotype.Component;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.stream.Collectors;

@Component
public class CorporateEventCatalog implements EventPlanningCatalog {

    private static final List<EventCatalogEntry> SHARED_BASELINE = List.of(
        new EventCatalogEntry("venue", "venue-and-space", "Venue",
            ServiceCategory.VENUE_AND_SPACE, Priority.CRITICAL, ServiceTiming.HYBRID,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Venue Manager", "No venue = no event", List.of(),
            5, 90),
        new EventCatalogEntry("catering", "catering-and-hospitality", "Catering",
            ServiceCategory.CATERING_AND_HOSPITALITY, Priority.HIGH, ServiceTiming.EVENT_DAY,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Catering Manager", "Attendees without catering may be dissatisfied",
            List.of("registration"),
            3, 2),
        new EventCatalogEntry("registration", "registration-and-delegates", "Registration",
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
        new EventCatalogEntry("branding-signage", "branding-print-signage", "Branding & Signage",
            ServiceCategory.BRANDING_AND_SIGNAGE, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Brand Manager", "Poor branding undermines professional image",
            List.of("venue"),
            7, 21),
        new EventCatalogEntry("event-tech", "av-production-and-tech", "Event Technology",
            ServiceCategory.EVENT_TECHNOLOGY, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Event Tech Lead", "Registration / app / polling without infrastructure",
            List.of("registration"),
            5, 14),
        new EventCatalogEntry("communications", "communications-and-marketing", "Communications",
            ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.MEDIUM, ServiceTiming.HYBRID,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Communications Manager", "Without comms, audience does not show up",
            List.of("registration"),
            8, 7),
        new EventCatalogEntry("insurance-compliance", "risk-compliance-sustainability",
            "Insurance & Compliance",
            ServiceCategory.LEGAL_COMPLIANCE_AND_INSURANCE, Priority.HIGH, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Risk Manager", "Uninsured events carry financial risk",
            List.of("venue"),
            3, 30),
        new EventCatalogEntry("event-programme-management", "programme-and-content",
            "Event Programme Management",
            ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Content Director", "No structured programme means the event has no backbone",
            List.of(),
            10, 60),
        new EventCatalogEntry("stakeholder-register", "stakeholder-governance",
            "Stakeholder Register",
            ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Project Director", "Unmanaged stakeholders create last-minute demands and friction",
            List.of(),
            5, 60),
        new EventCatalogEntry("budget-tracking", "budget-financial-control",
            "Budget Tracking & Reporting",
            ServiceCategory.FINANCE_AND_PROCUREMENT, Priority.CRITICAL, ServiceTiming.HYBRID,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Finance Manager", "No cost visibility leads to overspend with no early warning",
            List.of(),
            3, 90),
        new EventCatalogEntry("procurement-po-management", "budget-financial-control",
            "Procurement & Purchase Order Management",
            ServiceCategory.FINANCE_AND_PROCUREMENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Finance Manager", "Vendor payments blocked without approved POs",
            List.of("budget-tracking"),
            5, 60),
        new EventCatalogEntry("invoice-payment-management", "budget-financial-control",
            "Invoice & Payment Management",
            ServiceCategory.FINANCE_AND_PROCUREMENT, Priority.HIGH, ServiceTiming.HYBRID,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Finance Manager", "Invoice disputes and late payment penalties",
            List.of("procurement-po-management"),
            3, 30),
        new EventCatalogEntry("post-event-financial-reconciliation", "budget-financial-control",
            "Post-Event Financial Reconciliation",
            ServiceCategory.FINANCE_AND_PROCUREMENT, Priority.MEDIUM, ServiceTiming.POST_EVENT,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            "Finance Manager", "Budget vs actuals never closed — repeat overspends go undetected",
            List.of("budget-tracking"),
            2, 14)
                                                                          );

    @Override
    public EventType eventType() {
        return EventType.CORPORATE_EVENT;
    }

    @Override
    public List<RiskTemplate> defaultRisks(String subtypeName) {
        return riskExtras(subtypeName);
    }

    @Override
    public List<WorkstreamDefinition> workstreams(String subtypeName) {
        List<EventCatalogEntry> entries = new ArrayList<>(SHARED_BASELINE);
        entries.addAll(subtypeExtras(subtypeName));
        entries.addAll(CONDITIONAL_ENTRIES);
        return toWorkstreamDefinitions(subtypeName, entries);
    }

    @Override
    public List<WorkstreamDefinition> resolvedWorkstreams(String subtypeName, CorporateEventNormalization normalization) {
        return workstreams(subtypeName).stream()
            .map(workstream -> new WorkstreamDefinition(
                workstream.slug(),
                workstream.displayName(),
                workstream.description(),
                workstream.defaultOwnerRole(),
                workstream.defaultPriority(),
                workstream.services().stream()
                    .filter(service -> matches(service.condition(), normalization))
                    .toList()
            ))
            .toList();
    }

    private List<WorkstreamDefinition> toWorkstreamDefinitions(String subtypeName, List<EventCatalogEntry> entries) {
        Map<String, List<EventCatalogEntry>> byWorkstream = entries.stream()
            .collect(Collectors.groupingBy(EventCatalogEntry::workstreamSlug));
        List<WorkstreamTemplate> templates = new ArrayList<>(SHARED_WORKSTREAMS);
        templates.addAll(workstreamExtras(subtypeName));
        return templates.stream()
            .map(ws -> new WorkstreamDefinition(
                ws.slug(), ws.displayName(), ws.description(),
                ws.defaultOwnerRole(), ws.defaultPriority(),
                byWorkstream.getOrDefault(ws.slug(), List.of()).stream()
                    .map(CorporateEventCatalog::toServiceDefinition)
                    .toList()
            ))
            .toList();
    }

    private static ServiceDefinition toServiceDefinition(EventCatalogEntry e) {
        return new ServiceDefinition(
            e.slug(), e.displayName(), e.category(),
            e.defaultPriority(), e.defaultTiming(), e.defaultStatus(),
            e.requiredPhase(), e.defaultOwnerRole(), e.riskIfMissing(),
            e.dependsOnSlugs(), e.durationDays(), e.finishByOffsetDays(),
            ENTRY_CONDITIONS.get(e.slug())
        );
    }

    private static boolean matches(ServiceCondition condition, CorporateEventNormalization normalization) {
        if (condition == null) return true;
        return switch (condition) {
            case MULTI_DAY -> isMultiDay(normalization);
            case MENTIONS_TRANSPORT -> mentionsTransport(normalization);
            case LARGE_AUDIENCE -> largeAudience(normalization);
            case MENTIONS_CONTENT_CAPTURE -> mentionsContentCapture(normalization);
            case MENTIONS_SPEAKERS -> mentionsSpeakers(normalization);
            case MENTIONS_SUSTAINABILITY -> mentionsSustainability(normalization);
        };
    }

    private static boolean isMultiDay(CorporateEventNormalization n) {
        if (n == null || n.eventIdentity() == null) return false;
        List<String> dates = n.eventIdentity().dates();
        if (dates == null || dates.size() < 2) return false;
        return !dates.get(0).equals(dates.get(dates.size() - 1));
    }

    private static boolean mentionsTransport(CorporateEventNormalization n) {
        return mentionsAny(n, "shuttle", "transfer", "coach", "transport");
    }

    private static boolean largeAudience(CorporateEventNormalization n) {
        if (n == null || n.audience() == null) return false;
        Integer attendance = n.audience().onsitePlanningCount();
        if (attendance != null && attendance > 100) return true;
        return mentionsAny(n, "VIP", "press", "public");
    }

    private static boolean mentionsContentCapture(CorporateEventNormalization n) {
        return mentionsAny(n, "photography", "videography", "content capture", "press", "recap");
    }

    private static boolean mentionsSpeakers(CorporateEventNormalization n) {
        return mentionsAny(n, "keynote", "panellist", "panel", "speaker");
    }

    private static boolean mentionsSustainability(CorporateEventNormalization n) {
        return mentionsAny(n, "ESG", "carbon", "sustainability", "WorldClimate");
    }

    private static boolean mentionsAny(CorporateEventNormalization n, String... terms) {
        if (n == null) return false;
        List<String> haystacks = new ArrayList<>();
        if (n.clarificationQuestions() != null) {
            n.clarificationQuestions().stream()
                .map(CorporateEventNormalization.ClarificationQuestionItem::question)
                .filter(java.util.Objects::nonNull)
                .forEach(haystacks::add);
        }
        if (n.assumptions() != null) {
            n.assumptions().forEach(a -> {
                if (a.assumption() != null) haystacks.add(a.assumption());
                if (a.basis() != null) haystacks.add(a.basis());
            });
        }
        if (n.audience() != null && n.audience().audienceProfile() != null) {
            haystacks.add(n.audience().audienceProfile());
        }
        for (String haystack : haystacks) {
            String lower = haystack.toLowerCase();
            for (String term : terms) {
                if (lower.contains(term.toLowerCase())) return true;
            }
        }
        return false;
    }

    private static List<WorkstreamTemplate> SHARED_WORKSTREAMS;

    private static final List<RiskTemplate> NO_RISKS = List.of();

    private static final EventCatalogEntry ACCOMMODATION = new EventCatalogEntry(
        "accommodation", "travel-accommodation-transport", "Accommodation",
        ServiceCategory.ACCOMMODATION, Priority.MEDIUM, ServiceTiming.HYBRID,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Logistics Coordinator", "Overnight delegates without rooms",
        List.of("registration"));

    private static final EventCatalogEntry TRANSPORT = new EventCatalogEntry(
        "transport-logistics", "travel-accommodation-transport", "Transport & Logistics",
        ServiceCategory.TRANSPORT_AND_LOGISTICS, Priority.MEDIUM, ServiceTiming.HYBRID,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Logistics Coordinator", "Delegates struggle with venue access",
        List.of("venue"));

    private static final EventCatalogEntry SECURITY = new EventCatalogEntry(
        "security", "risk-compliance-sustainability", "Security & Access Control",
        ServiceCategory.SECURITY_AND_ACCESS_CONTROL, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Security Manager", "Safety incident or unauthorised access",
        List.of("venue"));

    private static final EventCatalogEntry PHOTOGRAPHY = new EventCatalogEntry(
        "photography-videography", "communications-and-marketing", "Photography & Videography",
        ServiceCategory.MEDIA_PHOTO_VIDEO, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Communications Manager", "Missed content capture opportunity",
        List.of("av-production"));

    private static final EventCatalogEntry SPEAKER_MGMT = new EventCatalogEntry(
        "speaker-management", "programme-and-content", "Speaker Management",
        ServiceCategory.SPEAKER_MANAGEMENT, Priority.HIGH, ServiceTiming.HYBRID,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Content Director", "Speakers unprepared or unsupported",
        List.of("av-production"));

    private static final EventCatalogEntry SUSTAINABILITY = new EventCatalogEntry(
        "sustainability-reporting", "risk-compliance-sustainability", "Sustainability Reporting",
        ServiceCategory.SUSTAINABILITY_AND_ESG, Priority.LOW, ServiceTiming.POST_EVENT,
        ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
        "Sustainability Officer", "ESG reporting commitments missed",
        List.of());

    private static final List<EventCatalogEntry> CONDITIONAL_ENTRIES = List.of(
        ACCOMMODATION, TRANSPORT, SECURITY, PHOTOGRAPHY, SPEAKER_MGMT, SUSTAINABILITY
    );

    private static final Map<String, ServiceCondition> ENTRY_CONDITIONS = Map.of(
        "accommodation",           ServiceCondition.MULTI_DAY,
        "transport-logistics",     ServiceCondition.MENTIONS_TRANSPORT,
        "security",                ServiceCondition.LARGE_AUDIENCE,
        "photography-videography", ServiceCondition.MENTIONS_CONTENT_CAPTURE,
        "speaker-management",      ServiceCondition.MENTIONS_SPEAKERS,
        "sustainability-reporting", ServiceCondition.MENTIONS_SUSTAINABILITY
    );

    static {
        SHARED_WORKSTREAMS = List.of(
            ws("venue-and-space", "Venue & Space Planning",
                "Source and prepare the event venue", "Venue Manager", Priority.HIGH),
            ws("programme-and-content", "Programme & Content",
                "Design and manage the event programme", "Content Director", Priority.HIGH),
            ws("registration-and-delegates", "Registration & Delegate Management",
                "Manage attendee registration and delegate experience", "Registration Lead", Priority.MEDIUM),
            ws("catering-and-hospitality", "Catering & Hospitality",
                "Food, beverage, and hospitality services", "Catering Manager", Priority.MEDIUM),
            ws("av-production-and-tech", "AV, Production & Event Technology",
                "Audio-visual, lighting, and technical production", "AV Manager", Priority.HIGH),
            ws("branding-print-signage", "Branding, Print & Signage",
                "Event branding, wayfinding, and print", "Brand Manager", Priority.MEDIUM),
            ws("communications-and-marketing", "Communications & Marketing",
                "Internal and external communications", "Communications Manager", Priority.MEDIUM),
            ws("travel-accommodation-transport", "Travel, Accommodation & Transport",
                "Delegate travel, accommodation, and transfers", "Logistics Coordinator", Priority.LOW),
            ws("risk-compliance-sustainability", "Risk, Compliance & Sustainability",
                "Risk register, regulatory compliance, sustainability reporting", "Risk Manager", Priority.HIGH),
            ws("stakeholder-governance", "Stakeholder Governance",
                "Stakeholder management and governance approvals", "Project Director", Priority.MEDIUM),
            ws("budget-financial-control", "Budget & Financial Control",
                "Track and manage event budget", "Finance Manager", Priority.HIGH)
        );
    }

    private static WorkstreamTemplate ws(String slug, String displayName,
                                          String description, String ownerRole, Priority priority) {
        return new WorkstreamTemplate(slug, displayName, description, ownerRole, priority);
    }

    private static RiskTemplate risk(String slug, String text, Priority likelihood,
        Priority impact, String mitigation, List<String> linkedSlugs) {
        return new RiskTemplate(slug, text, likelihood, impact, mitigation, linkedSlugs);
    }

    private static EventCatalogEntry extra(String slug, String workstreamSlug, String displayName,
        ServiceCategory category, Priority priority,
        ServiceTiming timing, String ownerRole,
        String riskIfMissing, List<String> dependsOn) {
        return new EventCatalogEntry(slug, workstreamSlug, displayName, category, priority, timing,
            ServiceRequirementStatus.REQUIRED, PhaseScope.PLANNING,
            ownerRole, riskIfMissing, dependsOn);
    }

    private List<WorkstreamTemplate> workstreamExtras(String subtypeName) {
        if (subtypeName == null) return List.of();
        return switch (subtypeName) {
            case "PRODUCT_LAUNCH" -> List.of(
                ws("product-demo-messaging", "Product Demo & Messaging",
                    "Product demonstration and messaging", "Product Manager", Priority.HIGH),
                ws("media-pr", "Media & PR",
                    "Press, media, and analyst relations", "PR Manager", Priority.HIGH)
            );
            case "AWARDS_GALA" -> List.of(
                ws("awards-protocol", "Awards Protocol",
                    "Awards ceremony protocol and flow", "Ceremony Director", Priority.HIGH),
                ws("entertainment-stage", "Entertainment & Stage Flow",
                    "Stage management and entertainment", "Stage Manager", Priority.HIGH)
            );
            case "LEADERSHIP_SUMMIT" -> List.of(
                ws("strategy-content", "Strategy Content",
                    "Leadership strategy content development", "Strategy Director", Priority.HIGH),
                ws("executive-alignment", "Executive Stakeholder Alignment",
                    "Executive alignment sessions", "Chief of Staff", Priority.HIGH)
            );
            case "ANNUAL_GENERAL_MEETING" -> List.of(
                ws("governance-voting", "Governance & Voting",
                    "AGM governance and voting procedures", "Company Secretary", Priority.CRITICAL),
                ws("shareholder-comms", "Shareholder Communications",
                    "Shareholder relations", "Investor Relations", Priority.HIGH)
            );
            case "TRAINING_WORKSHOP" -> List.of(
                ws("learning-design", "Learning Design",
                    "Instructional design and materials", "Learning Designer", Priority.HIGH),
                ws("facilitator-mgmt", "Facilitator Management",
                    "Trainer / facilitator coordination", "Training Lead", Priority.HIGH)
            );
            case "TRADE_SHOW_EXPO" -> List.of(
                ws("exhibitor-management", "Exhibitor Management",
                    "Exhibitor relations and logistics", "Exhibitor Coordinator", Priority.HIGH),
                ws("booth-floor-plan", "Booth & Floor Plan",
                    "Floor plan and booth design", "Floor Plan Designer", Priority.HIGH)
            );
            case "INVESTOR_EVENT" -> List.of(
                ws("investor-relations", "Investor Relations",
                    "Investor briefing and collateral", "Investor Relations", Priority.HIGH),
                ws("regulatory-disclosure", "Regulatory Disclosure",
                    "Regulatory and disclosure controls", "Compliance Officer", Priority.CRITICAL)
            );
            case "PRESS_BRIEFING" -> List.of(
                ws("media-relations", "Media Relations",
                    "Press list, embargoes, distribution", "PR Manager", Priority.HIGH),
                ws("spokesperson-prep", "Spokesperson Preparation",
                    "Spokesperson briefing and rehearsal", "Communications Manager", Priority.HIGH)
            );
            case "RECRUITMENT_EVENT" -> List.of(
                ws("candidate-pipeline", "Candidate Pipeline",
                    "Candidate sourcing and assessment", "Talent Acquisition Lead", Priority.HIGH),
                ws("employer-branding", "Employer Branding",
                    "Employer brand activation and collateral", "Employer Brand Manager", Priority.MEDIUM)
            );
            default -> List.of();
        };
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

    private List<EventCatalogEntry> subtypeExtras(String subtypeName) {
        if (subtypeName == null) return List.of();
        return switch (subtypeName) {
            case "CORPORATE_CONFERENCE" -> List.of(
                extra("session-programme-design", "programme-and-content", "Session Programme Design",
                    ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Content Director", "Unfocused agenda loses audience engagement",
                    List.of()),
                extra("breakout-rooms", "av-production-and-tech", "Breakout Rooms",
                    ServiceCategory.AV_AND_PRODUCTION, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "AV Manager", "Breakout sessions fail without room tech",
                    List.of("av-production", "venue")),
                extra("delegate-packs", "branding-print-signage", "Delegate Packs",
                    ServiceCategory.BRANDING_AND_SIGNAGE, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
                    "Brand Manager", "Delegates lack essential event information",
                    List.of("branding-signage")),
                extra("post-event-survey", "communications-and-marketing", "Post-Event Survey",
                    ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.MEDIUM, ServiceTiming.POST_EVENT,
                    "Communications Manager", "No feedback loop for improvement",
                    List.of("communications"))
                                                  );
            case "LEADERSHIP_SUMMIT" -> List.of(
                extra("strategy-content-curation", "strategy-content", "Strategy Content Curation",
                    ServiceCategory.PROGRAMME_AND_CONTENT, Priority.CRITICAL, ServiceTiming.PRE_EVENT,
                    "Strategy Director", "Summit lacks strategic direction",
                    List.of()),
                extra("executive-briefings", "executive-alignment", "Executive Briefings",
                    ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Chief of Staff", "Leaders arrive misaligned",
                    List.of("strategy-content-curation")),
                extra("confidentiality-controls", "risk-compliance-sustainability", "Confidentiality Controls",
                    ServiceCategory.LEGAL_COMPLIANCE_AND_INSURANCE, Priority.HIGH, ServiceTiming.HYBRID,
                    "Risk Manager", "Confidential strategic material leaks",
                    List.of()),
                extra("summit-output-publication", "communications-and-marketing", "Summit Output Publication",
                    ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.MEDIUM, ServiceTiming.POST_EVENT,
                    "Communications Manager", "Strategy decisions not cascaded",
                    List.of("communications"))
                                               );
            case "PRODUCT_LAUNCH" -> List.of(
                extra("product-demo-station", "product-demo-messaging", "Product Demo Station",
                    ServiceCategory.PROGRAMME_AND_CONTENT, Priority.CRITICAL, ServiceTiming.EVENT_DAY,
                    "Product Manager", "Demo failure = launch failure",
                    List.of("av-production", "venue")),
                extra("reveal-film", "media-pr", "Reveal Film",
                    ServiceCategory.MEDIA_PHOTO_VIDEO, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Marketing Lead", "Missing the centrepiece moment",
                    List.of("av-production")),
                extra("media-press-pack", "media-pr", "Media & Press Pack",
                    ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "PR Manager", "Press misreports the launch",
                    List.of("communications")),
                extra("investor-briefings", "media-pr", "Investor Briefings",
                    ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Investor Relations", "Missed investor follow-up window",
                    List.of()),
                extra("lead-capture-pipeline", "product-demo-messaging", "Lead Capture Pipeline",
                    ServiceCategory.EVENT_TECHNOLOGY, Priority.HIGH, ServiceTiming.HYBRID,
                    "Sales Director", "No qualified pipeline from launch",
                    List.of("registration")),
                extra("early-adopter-programme", "product-demo-messaging", "Early Adopter Programme",
                    ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.MEDIUM, ServiceTiming.POST_EVENT,
                    "Customer Success Lead", "Launch momentum decays without programme",
                    List.of("lead-capture-pipeline"))
                                            );
            case "AWARDS_GALA" -> List.of(
                extra("awards-protocol", "awards-protocol", "Awards Protocol",
                    ServiceCategory.AWARDS_AND_ENTERTAINMENT, Priority.CRITICAL, ServiceTiming.EVENT_DAY,
                    "Ceremony Director", "Awards in wrong order or misspelled names",
                    List.of("av-production")),
                extra("trophy-fabrication", "awards-protocol", "Trophy Fabrication",
                    ServiceCategory.AWARDS_AND_ENTERTAINMENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Ceremony Director", "Trophies not ready by ceremony",
                    List.of()),
                extra("mc-host", "entertainment-stage", "MC / Host",
                    ServiceCategory.AWARDS_AND_ENTERTAINMENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Stage Manager", "Run of show drifts without host",
                    List.of("av-production")),
                extra("entertainment-production", "entertainment-stage", "Entertainment Production",
                    ServiceCategory.AWARDS_AND_ENTERTAINMENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Entertainment Producer", "Entertainment segment fails",
                    List.of("av-production")),
                extra("gala-protocol", "entertainment-stage", "Gala Protocol",
                    ServiceCategory.AWARDS_AND_ENTERTAINMENT, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
                    "Ceremony Director", "Protocol breaches undermine prestige",
                    List.of("awards-protocol"))
                                         );
            case "ANNUAL_GENERAL_MEETING" -> List.of(
                extra("shareholder-registration", "governance-voting", "Shareholder Registration",
                    ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT, Priority.CRITICAL, ServiceTiming.PRE_EVENT,
                    "Company Secretary", "Members cannot vote without registration",
                    List.of("registration")),
                extra("voting-mechanism", "governance-voting", "Voting Mechanism",
                    ServiceCategory.EVENT_TECHNOLOGY, Priority.CRITICAL, ServiceTiming.EVENT_DAY,
                    "Company Secretary", "Resolutions fail without valid voting",
                    List.of("shareholder-registration")),
                extra("governance-documentation", "governance-voting", "Governance Documentation",
                    ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT, Priority.HIGH, ServiceTiming.POST_EVENT,
                    "Company Secretary", "Audit trail incomplete",
                    List.of("minute-taking")),
                extra("minute-taking", "governance-voting", "Minute Taking",
                    ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Company Secretary", "No record of decisions",
                    List.of()),
                extra("regulatory-filings", "governance-voting", "Regulatory Filings",
                    ServiceCategory.LEGAL_COMPLIANCE_AND_INSURANCE, Priority.CRITICAL, ServiceTiming.POST_EVENT,
                    "Company Secretary", "Late or missing filing penalties",
                    List.of("governance-documentation"))
                                                    );
            case "BOARD_MEETING" -> List.of(
                extra("board-pack-distribution", "stakeholder-governance", "Board Pack Distribution",
                    ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT, Priority.CRITICAL, ServiceTiming.PRE_EVENT,
                    "Company Secretary", "Directors arrive unprepared", List.of()),
                extra("minute-taking", "stakeholder-governance", "Minute Taking",
                    ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Company Secretary", "No record of decisions", List.of()),
                extra("confidentiality-controls", "risk-compliance-sustainability", "Confidentiality Controls",
                    ServiceCategory.LEGAL_COMPLIANCE_AND_INSURANCE, Priority.HIGH, ServiceTiming.HYBRID,
                    "Risk Manager", "Confidential information leaks", List.of()),
                extra("governance-documentation", "stakeholder-governance", "Governance Documentation",
                    ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT, Priority.HIGH, ServiceTiming.POST_EVENT,
                    "Company Secretary", "Audit trail incomplete", List.of("minute-taking"))
                                           );
            case "EXECUTIVE_RETREAT" -> List.of(
                extra("retreat-programme", "programme-and-content", "Retreat Programme",
                    ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Strategy Director", "Retreat lacks structure and purpose",
                    List.of()),
                extra("wellness-activities", "programme-and-content", "Wellness Activities",
                    ServiceCategory.OTHER, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
                    "Wellness Coordinator", "Retreat feels like a meeting, not a reset",
                    List.of()),
                extra("private-dining", "catering-and-hospitality", "Private Dining",
                    ServiceCategory.CATERING_AND_HOSPITALITY, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Catering Manager", "Executive dining undermines retreat quality",
                    List.of("catering")),
                extra("offsite-venue-vetting", "venue-and-space", "Offsite Venue Vetting",
                    ServiceCategory.VENUE_AND_SPACE, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Venue Manager", "Venue does not meet executive expectations",
                    List.of("venue"))
                                               );
            case "TRAINING_WORKSHOP" -> List.of(
                extra("learning-design", "learning-design", "Learning Design",
                    ServiceCategory.PROGRAMME_AND_CONTENT, Priority.CRITICAL, ServiceTiming.PRE_EVENT,
                    "Learning Designer", "Workshop lacks pedagogical structure",
                    List.of()),
                extra("facilitator-management", "facilitator-mgmt", "Facilitator Management",
                    ServiceCategory.SPEAKER_MANAGEMENT, Priority.HIGH, ServiceTiming.HYBRID,
                    "Training Lead", "Facilitator no-show or under-prepared",
                    List.of()),
                extra("training-materials", "learning-design", "Training Materials",
                    ServiceCategory.BRANDING_AND_SIGNAGE, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Learning Designer", "Delegates have no reference materials",
                    List.of("branding-signage")),
                extra("assessment-certification", "learning-design", "Assessment & Certification",
                    ServiceCategory.PROGRAMME_AND_CONTENT, Priority.MEDIUM, ServiceTiming.POST_EVENT,
                    "Learning Designer", "No proof of learning outcomes",
                    List.of()),
                extra("breakout-rooms", "av-production-and-tech", "Breakout Rooms",
                    ServiceCategory.AV_AND_PRODUCTION, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "AV Manager", "Breakout exercises stall without room tech",
                    List.of("av-production", "venue"))
                                               );
            case "SEMINAR" -> List.of(
                extra("speaker-content-prep", "programme-and-content", "Speaker Content Preparation",
                    ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Content Director", "Speaker content is off-message or irrelevant",
                    List.of()),
                extra("cpd-tracking", "registration-and-delegates", "CPD Tracking",
                    ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT, Priority.MEDIUM, ServiceTiming.POST_EVENT,
                    "Registration Lead", "Professionals lose CPD evidence",
                    List.of("registration")),
                extra("audience-q-and-a", "programme-and-content", "Audience Q&A",
                    ServiceCategory.PROGRAMME_AND_CONTENT, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
                    "Content Director", "Audience disengagement without interaction",
                    List.of("av-production"))
                                     );
            case "NETWORKING_EVENT" -> List.of(
                extra("networking-facilitation", "programme-and-content", "Networking Facilitation",
                    ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Event Host", "Guests cluster in existing cliques",
                    List.of()),
                extra("name-badges", "registration-and-delegates", "Name Badges",
                    ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
                    "Registration Lead", "Guests cannot identify each other",
                    List.of("registration")),
                extra("conversation-prompts", "programme-and-content", "Conversation Prompts",
                    ServiceCategory.OTHER, Priority.LOW, ServiceTiming.EVENT_DAY,
                    "Event Host", "Awkward silences reduce networking value",
                    List.of())
                                              );
            case "INVESTOR_EVENT" -> List.of(
                extra("ir-collateral", "investor-relations", "IR Collateral",
                    ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.CRITICAL, ServiceTiming.PRE_EVENT,
                    "Investor Relations", "Investors walk away without materials",
                    List.of("communications")),
                extra("financial-disclosure", "regulatory-disclosure", "Financial Disclosure",
                    ServiceCategory.LEGAL_COMPLIANCE_AND_INSURANCE, Priority.CRITICAL, ServiceTiming.PRE_EVENT,
                    "Compliance Officer", "Regulatory disclosure breach",
                    List.of()),
                extra("analyst-briefings", "investor-relations", "Analyst Briefings",
                    ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Investor Relations", "Analyst sentiment unmanaged",
                    List.of("ir-collateral")),
                extra("one-on-one-scheduling", "investor-relations", "1:1 Scheduling",
                    ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Investor Relations", "Missed high-value investor conversations",
                    List.of("registration")),
                extra("regulatory-disclosure", "regulatory-disclosure", "Regulatory Disclosure",
                    ServiceCategory.LEGAL_COMPLIANCE_AND_INSURANCE, Priority.HIGH, ServiceTiming.POST_EVENT,
                    "Compliance Officer", "Post-event filing deadline missed",
                    List.of("financial-disclosure"))
                                            );
            case "PRESS_BRIEFING" -> List.of(
                extra("media-list-mgmt", "media-relations", "Media List Management",
                    ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "PR Manager", "Wrong or incomplete media list",
                    List.of()),
                extra("press-kit", "media-relations", "Press Kit",
                    ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.CRITICAL, ServiceTiming.PRE_EVENT,
                    "PR Manager", "Journalists lack accurate information",
                    List.of("communications")),
                extra("spokesperson-prep", "spokesperson-prep", "Spokesperson Preparation",
                    ServiceCategory.SPEAKER_MANAGEMENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Communications Manager", "Spokesperson off-message or unready",
                    List.of()),
                extra("embargo-mgmt", "media-relations", "Embargo Management",
                    ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
                    "PR Manager", "Embargo break damages media trust",
                    List.of("press-kit")),
                extra("post-briefing-distribution", "media-relations", "Post-Briefing Distribution",
                    ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.MEDIUM, ServiceTiming.POST_EVENT,
                    "PR Manager", "No-shows miss the story",
                    List.of("communications"))
                                            );
            case "COMPANY_TOWN_HALL" -> List.of(
                extra("ceo-stage-mgmt", "programme-and-content", "CEO Stage Management",
                    ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Stage Manager", "CEO presentation falls flat",
                    List.of("av-production")),
                extra("audience-q-and-a", "programme-and-content", "Audience Q&A",
                    ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Event Host", "Employee questions go unanswered",
                    List.of("av-production")),
                extra("internal-streaming", "av-production-and-tech", "Internal Streaming",
                    ServiceCategory.EVENT_TECHNOLOGY, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "AV Manager", "Remote staff excluded from town hall",
                    List.of("event-tech")),
                extra("recording-distribution", "communications-and-marketing", "Recording Distribution",
                    ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.MEDIUM, ServiceTiming.POST_EVENT,
                    "Communications Manager", "Absent employees miss the message",
                    List.of("internal-streaming"))
                                               );
            case "TEAM_OFFSITE" -> List.of(
                extra("offsite-venue-vetting", "venue-and-space", "Offsite Venue Vetting",
                    ServiceCategory.VENUE_AND_SPACE, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Venue Manager", "Venue unsuitable for team activities",
                    List.of("venue")),
                extra("team-building-activities", "programme-and-content", "Team Building Activities",
                    ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Facilitator", "Offsite feels like a regular workday",
                    List.of("offsite-venue-vetting")),
                extra("group-facilitation", "programme-and-content", "Group Facilitation",
                    ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Facilitator", "Conversations lack structure and outcomes",
                    List.of()),
                extra("evening-programme", "programme-and-content", "Evening Programme",
                    ServiceCategory.AWARDS_AND_ENTERTAINMENT, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
                    "Event Coordinator", "Evening feels like an afterthought",
                    List.of("catering"))
                                          );
            case "CORPORATE_DINNER" -> List.of(
                extra("table-plan-mgmt", "programme-and-content", "Table Plan Management",
                    ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Event Coordinator", "Poor seating undermines networking",
                    List.of("registration")),
                extra("vip-host-allocation", "stakeholder-governance", "VIP Host Allocation",
                    ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Project Director", "VIP guests feel neglected",
                    List.of("table-plan-mgmt")),
                extra("evening-entertainment", "programme-and-content", "Evening Entertainment",
                    ServiceCategory.AWARDS_AND_ENTERTAINMENT, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
                    "Entertainment Producer", "Dinner feels flat without atmosphere",
                    List.of("av-production"))
                                              );
            case "RECRUITMENT_EVENT" -> List.of(
                extra("candidate-mgmt", "candidate-pipeline", "Candidate Management",
                    ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT, Priority.HIGH, ServiceTiming.HYBRID,
                    "Talent Acquisition Lead", "Candidates lost in the pipeline",
                    List.of("registration")),
                extra("employer-branding", "employer-branding", "Employer Branding",
                    ServiceCategory.BRANDING_AND_SIGNAGE, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Employer Brand Manager", "Event fails to sell the employer story",
                    List.of("branding-signage")),
                extra("assessment-stations", "candidate-pipeline", "Assessment Stations",
                    ServiceCategory.OTHER, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Talent Acquisition Lead", "No structured candidate evaluation",
                    List.of("candidate-mgmt")),
                extra("recruiter-mgmt", "candidate-pipeline", "Recruiter Management",
                    ServiceCategory.OTHER, Priority.MEDIUM, ServiceTiming.HYBRID,
                    "Talent Acquisition Lead", "Recruiters unprepared or absent",
                    List.of()),
                extra("post-event-pipeline", "candidate-pipeline", "Post-Event Pipeline",
                    ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT, Priority.HIGH, ServiceTiming.POST_EVENT,
                    "Talent Acquisition Lead", "Candidates not followed up",
                    List.of("candidate-mgmt"))
                                               );
            case "TRADE_SHOW_EXPO" -> List.of(
                extra("exhibitor-management", "exhibitor-management", "Exhibitor Management",
                    ServiceCategory.OTHER, Priority.CRITICAL, ServiceTiming.HYBRID,
                    "Exhibitor Coordinator", "Exhibitors no-show or under-prepared", List.of("venue")),
                extra("floor-plan-design", "booth-floor-plan", "Floor Plan Design",
                    ServiceCategory.VENUE_AND_SPACE, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Floor Plan Designer", "Poor visitor flow", List.of("venue")),
                extra("sponsor-activations", "exhibitor-management", "Sponsor Activations",
                    ServiceCategory.OTHER, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Sponsor Lead", "Sponsors withdraw next year", List.of("exhibitor-management")),
                extra("stand-build", "booth-floor-plan", "Stand Build",
                    ServiceCategory.OTHER, Priority.HIGH, ServiceTiming.PRE_EVENT,
                    "Stand Build Lead", "Stands not ready by open", List.of("floor-plan-design")),
                extra("lead-scanners", "exhibitor-management", "Lead Scanners",
                    ServiceCategory.EVENT_TECHNOLOGY, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
                    "Event Tech Lead", "Exhibitors cannot capture leads", List.of("event-tech")),
                extra("visitor-mgmt", "registration-and-delegates", "Visitor Management",
                    ServiceCategory.REGISTRATION_AND_DELEGATE_MANAGEMENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Visitor Services Lead", "Long queues at entry", List.of("registration"))
                                             );
            case "CLIENT_APPRECIATION_EVENT" -> List.of(
                extra("client-vip-handling", "stakeholder-governance", "Client VIP Handling",
                    ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Account Manager", "Key clients feel unrecognised",
                    List.of("registration")),
                extra("gift-curation", "branding-print-signage", "Gift Curation",
                    ServiceCategory.BRANDING_AND_SIGNAGE, Priority.MEDIUM, ServiceTiming.PRE_EVENT,
                    "Brand Manager", "Generic gifts undermine the gesture",
                    List.of("branding-signage")),
                extra("evening-programme", "programme-and-content", "Evening Programme",
                    ServiceCategory.AWARDS_AND_ENTERTAINMENT, Priority.MEDIUM, ServiceTiming.EVENT_DAY,
                    "Event Coordinator", "Evening ends without memorable close",
                    List.of("av-production", "catering")),
                extra("client-feedback", "communications-and-marketing", "Client Feedback Collection",
                    ServiceCategory.COMMUNICATIONS_AND_MARKETING, Priority.MEDIUM, ServiceTiming.POST_EVENT,
                    "Account Manager", "No measurement of client sentiment",
                    List.of("communications"))
                                                       );
            case "INTERNAL_STRATEGY_SESSION" -> List.of(
                extra("strategy-facilitation", "programme-and-content", "Strategy Facilitation",
                    ServiceCategory.PROGRAMME_AND_CONTENT, Priority.CRITICAL, ServiceTiming.EVENT_DAY,
                    "Strategy Director", "Session drifts without facilitator",
                    List.of()),
                extra("breakout-mgmt", "programme-and-content", "Breakout Management",
                    ServiceCategory.PROGRAMME_AND_CONTENT, Priority.HIGH, ServiceTiming.EVENT_DAY,
                    "Strategy Director", "Breakouts lose focus and produce nothing",
                    List.of("av-production")),
                extra("confidentiality-controls", "risk-compliance-sustainability", "Confidentiality Controls",
                    ServiceCategory.LEGAL_COMPLIANCE_AND_INSURANCE, Priority.HIGH, ServiceTiming.HYBRID,
                    "Risk Manager", "Competitive intelligence leaks",
                    List.of()),
                extra("action-tracking", "stakeholder-governance", "Action Tracking",
                    ServiceCategory.GOVERNANCE_AND_STAKEHOLDER_MANAGEMENT, Priority.HIGH, ServiceTiming.POST_EVENT,
                    "Strategy Director", "Decisions made but never executed",
                    List.of("strategy-facilitation"))
                                                       );
            default -> List.of();
        };
    }
}
