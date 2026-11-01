package org.i19n.eventorch.modules.briefauthoring.domain;

import java.util.Arrays;
import java.util.Locale;

/** Canonical authoring taxonomy. Corporate planning is an adapter, not this format. */
public enum BriefField {
    EVENT_NAME("eventName", 1, "Working title", "eventIdentity.eventName", "Use the supplied name or suggest a specific working title; do not imply brand endorsement."),
    EVENT_KIND("eventKind", 1, "Kind of event", "eventIdentity.eventType", "Identify the event type and in-person, online or hybrid format from its purpose."),
    HOST("host", 1, "Host or organization", "eventIdentity.hostOrganisation", "Name the host only when supplied. Do not infer a legal entity or sponsor from the event type."),
    BACKGROUND("background", 1, "Background and strategic context", null, "Explain the business or personal need, why the event matters now, and how it supports wider priorities. Separate supplied context from proposed rationale."),
    PURPOSE("purpose", 1, "Purpose and desired outcomes", "objectives.primaryObjective", "State the primary outcome and supporting objectives. Describe the change attendees or the host should achieve, rather than activities alone."),
    SUCCESS("success", 1, "Objectives and measures of success", "objectives.successCriteria", "For each priority outcome include metric, target or target to agree, measurement method, proposed responsible role and measurement window. Keep registration, actual attendance and business outcomes distinct."),
    CORE_MESSAGES("coreMessages", 1, "Core messages and calls to action", null, "Describe what each audience should understand, feel and do. Identify claims or announcements needing approval; do not invent product capabilities."),
    TIMING("timing", 1, "Preferred timing and duration", "eventIdentity.duration", "Record supplied preferred dates, flexibility, arrival/departure pattern and duration. Keep approximate timing approximate."),
    START_DATE("startDate", 1, "Start date (YYYY-MM-DD, if decided)", "startDate", "Use an exact supplied calendar date. Keep alternative or uncertain dates in preferred timing."),
    END_DATE("endDate", 1, "End date (YYYY-MM-DD, if decided)", "endDate", "Use an exact supplied calendar date; do not invent a start or finish from a suggested programme."),
    TIMEZONE("timezone", 1, "Timezone (if decided)", "eventIdentity.timezone", "Use a supplied IANA timezone such as Africa/Lagos. A country or abbreviation alone may need clarification."),
    AUDIENCE("audience", 2, "Audience and participation mode", "audience.audienceProfile", "Distinguish primary and secondary audiences, their relationship to the host and their participation mode. Avoid assumed age, gender or personal characteristics."),
    AUDIENCE_NEEDS("audienceNeeds", 2, "Audience needs and value", null, "Explain why each audience would attend, what they need to gain, language or cultural considerations and how the experience addresses those needs."),
    ATTENDANCE("attendance", 2, "Attendance estimate or range", "audience.attendanceRange", "Retain supplied ranges and distinguish delegates, speakers, partners, crew and online registrations; do not combine unlike populations."),
    ONSITE_COUNT("onsiteCount", 2, "Onsite planning count (if decided)", "audience.onsitePlanningCount", "An exact non-negative integer supplied for onsite delegates. Keep ranges and crew counts in attendance notes."),
    ONLINE_COUNT("onlineCount", 2, "Online planning count (if decided)", "audience.onlinePlanningCount", "An exact non-negative integer supplied for the digital audience, identifying whether it represents registrations or expected viewers in the notes."),
    EXPERIENCE("experience", 2, "Guest experience and tone", null, "Describe the intended experience from invitation and arrival through participation and follow-up. Connect interaction and hospitality choices to the event outcomes."),
    BRANDING("branding", 2, "Brand and design requirements", "brandingAndSignage.brandingAssets", "Specify proposed design principles, required assets, signage and digital touchpoints, partner hierarchy and creative approval. Do not invent brand colours, assets or certification."),
    STAKEHOLDERS("stakeholders", 2, "Stakeholders and decision makers", "stakeholders", "Identify host, sponsor, audience representatives, partners and relevant decision-making roles. Named contacts must be supplied; suggested roles remain unassigned."),
    PROGRAMME("programme", 3, "Programme and session outcomes", "programme.agendaSummary", "Provide an ordered, event-specific outline: phase or supplied time | session | intended outcome | proposed lead role. Include interaction, breaks and follow-up; use relative phases when timing is undecided."),
    SPEAKERS("speakers", 3, "Speakers facilitators and contributors", null, "Describe required contributor roles, selection criteria, briefing, content approval and rehearsal. Do not name or confirm speakers without source support."),
    INCLUSIONS("inclusions", 3, "Scope of included work", "scope.inclusions", "Define the proposed planning and delivery responsibilities by work area, with clear boundaries between the host, planner, venue and suppliers."),
    EXCLUSIONS("exclusions", 3, "Exclusions and scope boundaries", "scope.exclusions", "List explicit exclusions and proposed boundaries needing agreement, including third-party responsibilities. Never quietly exclude an essential requirement."),
    DELIVERABLES("deliverables", 3, "Deliverables and acceptance evidence", "scope.deliverables", "For each main output state what will be delivered, proposed owner role, milestone and acceptance evidence. Include preparation, event delivery and post-event reporting."),
    VENUE("venue", 3, "Named venue (if decided)", "venueAndSpaces.venueName", "Record only a supplied venue name and its stated status. A preferred venue is not a confirmed booking; put functional needs in spaces."),
    CITY("city", 3, "City", "venueAndSpaces.city", "Use only a supplied host city; do not choose a destination from an example."),
    COUNTRY("country", 3, "Country", "venueAndSpaces.country", "Use only a supplied host country; do not infer budget currency, timezone or legal obligations from it."),
    SPACES("spaces", 3, "Spaces capacity and venue requirements", null, "Describe plenary, breakout, meeting, backstage, hospitality or online spaces appropriate to the format; include capacity basis, access, network/power needs and site verification."),
    PRODUCTION("production", 3, "Production and technology", "avProductionAndTechnology.technicalNotes", "Define sound, display, lighting, connectivity, event platforms, content capture and rehearsal needs proportionate to the event. Identify critical technical dependencies and backups."),
    COMMUNICATIONS("communications", 3, "Communications marketing and media", "communications.externalStrategy", "Map audience, message, channel, campaign phase, proposed owner and approval. Distinguish private invitations from public promotion and include practical pre-event information and follow-up."),
    REGISTRATION("registration", 3, "Registration and guest access", "registration.platform", "Describe invitation/eligibility rules, RSVP/check-in, capacity or waitlist controls, guest categories, access-needs collection and help. Suggest capabilities rather than a named supplier."),
    PARTNERS("partners", 3, "Partners sponsors and recognition", null, "Describe relevant partner roles, mutual deliverables, audience access and recognition approval. Do not invent sponsors or force a sponsorship model onto a private event."),
    BUDGET("budget", 4, "Planning budget amount (if decided)", "budget.total", "Use an exact supplied planning amount without currency symbols. Do not convert a range, estimate, quote or sample into approved spending authority."),
    CURRENCY("currency", 4, "Budget currency (ISO code)", "budget.currency", "Use a supplied currency code, name or unambiguous symbol and return its ISO code. An ambiguous dollar/yen/pound symbol or location alone does not establish currency."),
    BUDGET_NOTES("budgetNotes", 4, "Budget basis inclusions and assumptions", "budget.notes", "State the supplied range/status, tax basis, included/excluded costs, funding or revenue assumptions, contingency treatment and financial decisions still needed."),
    BUDGET_BREAKDOWN("budgetBreakdown", 4, "Budget categories and allocation basis", null, "List appropriate cost categories and what each covers. Use supplied allocations only; otherwise leave amounts to agree. Reconcile supplied subtotals and contingency to the stated total and flag discrepancies."),
    COMMERCIAL_CONTROLS("commercialControls", 4, "Commercial controls and procurement", null, "Propose estimate/quote review, purchasing authority, contract and deposit approval, change control, contingency release, cancellation/FX exposure where relevant and final reconciliation. Do not create authority."),
    DEADLINES("deadlines", 4, "Milestones dependencies and constraints", "complianceAndGovernance.governanceNotes", "Sequence brief approval, venue decision, content freeze, invitations, supplier commitments, rehearsal, readiness and reporting. Use relative milestones until dates are supplied; name dependencies and decision roles."),
    GOVERNANCE("governance", 4, "Responsibilities approvals and document control", "complianceAndGovernance.governanceNotes", "Identify proposed accountable roles, approval subjects, decision/escalation cadence and change records. Author, reviewer, sponsor and budget authority must remain unappointed if unknown. This draft has no signed approval."),
    ACCESSIBILITY("accessibility", 4, "Accessibility and inclusion", "accessibilityAndInclusion.additionalRequirements", "Plan how access needs will be collected and met across invitations, venue/platform, language, captioning, seating, dietary needs and support. Identify verification and a responsible role; do not claim compliance."),
    CATERING("catering", 4, "Catering and dietary requirements", "catering.style", "Describe relevant service moments, dietary/allergen handling, guest/crew coverage, service flow and decision needs. Do not invent menus, headcounts or contracts."),
    ACCOMMODATION("accommodation", 4, "Accommodation requirements", "accommodation.preferredHotel", "Use supplied hotels only. Describe rooming needs, arrival/departure pattern, access, rooming-list privacy and release/cancellation decisions without inventing reservations."),
    TRANSPORT("transport", 4, "Transport and logistics", "transportAndLogistics.logisticsNotes", "Describe arrivals, local movement, accessible transport, equipment/freight, load-in/out, permits to verify and proposed operational responsibilities where relevant."),
    RISKS("risks", 4, "Risk register and incident responsibilities", null, "For material event-specific risks give cause/event, possible impact, prevention, proposed accountable role and escalation trigger. Formal likelihood/severity ratings require assessment; do not assert they are approved."),
    CONTINGENCIES("contingencies", 4, "Contingencies and escalation", null, "Set practical fallback options for the critical risks, triggers, who would decide, communications route and recovery needs. Include safety/medical response coordination appropriate to the setting."),
    PRIVACY("privacy", 4, "Privacy confidentiality and permissions", null, "Describe minimum attendee data, purpose/consent, access and retention decisions, image/recording permissions, confidentiality and relevant specialist review. Avoid assuming a jurisdiction or legal compliance."),
    SUSTAINABILITY("sustainability", 4, "Sustainability and social responsibility", "sustainability.sustainabilityNotes", "Propose proportionate measurable actions for travel, materials, food/waste, suppliers and inclusion, with an evidence method and responsible role. Never claim carbon neutrality or certification without supplied evidence."),
    EVALUATION("evaluation", 4, "Evaluation reporting and follow-up", null, "Link outcomes to data collection, audience feedback, debrief, budget/supplier review and a post-event report. Include proposed responsibility and relative timing, plus commercial or commitment follow-up when relevant."),
    ASSUMPTIONS("assumptions", 4, "Planning assumptions", null, "List consequential assumptions separately from facts, explaining what needs confirmation and the effect if each is wrong. Do not repeat every suggestion."),
    OPEN_DECISIONS("openDecisions", 4, "Open decisions and next information needed", null, "Prioritize unresolved decisions: question | proposed decision role | relative decision point | affected work. Ask specific questions about purpose, audience, dates, format, budget and approvals as needed."),
    CONFLICTS("conflicts", 4, "Conflicting source details", null, "Quote incompatible source statements and explain the decision needed. Never silently choose between conflicting dates, counts, currencies or budget totals. Leave null when no conflict is identified.");

    public final String key;
    public final int chapter;
    public final String label;
    public final String planningPath;
    public final String guidance;

    BriefField(String key, int chapter, String label, String planningPath, String guidance) {
        this.key = key; this.chapter = chapter; this.label = label; this.planningPath = planningPath; this.guidance = guidance;
    }

    /** Suggestions cannot establish these factual choices, even in a first draft. */
    public boolean requiresSourceEvidence() {
        return switch (this) {
            case HOST, TIMING, START_DATE, END_DATE, TIMEZONE, ATTENDANCE, ONSITE_COUNT,
                 ONLINE_COUNT, VENUE, CITY, COUNTRY, BUDGET, CURRENCY -> true;
            default -> false;
        };
    }

    /** An unrelated refinement cannot replace a supplied/adopted field. */
    public boolean referencedBy(String instruction) {
        String request = " " + words(instruction) + " ";
        String phrase = key.replaceAll("([a-z])([A-Z])", "$1 $2");
        if (request.contains(" " + words(phrase) + " ") || request.contains(" " + words(label) + " ")) return true;
        String[] aliases = switch (this) {
            case EVENT_NAME -> new String[]{"title", "event name"};
            case EVENT_KIND -> new String[]{"event type", "event format"};
            case HOST -> new String[]{"organizer", "organiser", "host organization", "host organisation"};
            case SUCCESS -> new String[]{"kpi", "kpis", "success measures"};
            case TIMING -> new String[]{"duration", "preferred dates"};
            case START_DATE, END_DATE -> new String[]{"dates", "event date"};
            case ONSITE_COUNT -> new String[]{"onsite attendance", "on site attendance", "in person attendance"};
            case ONLINE_COUNT -> new String[]{"online attendance", "online viewers"};
            case PROGRAMME -> new String[]{"program", "agenda"};
            case SPACES -> new String[]{"venue requirements", "room requirements"};
            case GOVERNANCE -> new String[]{"approvals", "responsibilities"};
            case DEADLINES -> new String[]{"milestones"};
            case CONTINGENCIES -> new String[]{"fallback", "fallbacks", "contingency plan"};
            case PRIVACY -> new String[]{"confidentiality", "data protection"};
            default -> new String[0];
        };
        return Arrays.stream(aliases).anyMatch(alias -> request.contains(" " + alias + " "));
    }

    private static String words(String value) {
        return value.toLowerCase(Locale.ROOT).replaceAll("[^\\p{L}\\p{N}]+", " ").strip();
    }

    public static BriefField fromKey(String key) {
        return Arrays.stream(values()).filter(f -> f.key.equals(key)).findFirst()
            .orElseThrow(() -> new IllegalArgumentException("Unknown brief field."));
    }

    public static String chapterTitle(int chapter) {
        return switch (chapter) {
            case 1 -> "Event overview and objectives";
            case 2 -> "Audience and experience";
            case 3 -> "Scope and requirements";
            case 4 -> "Delivery and constraints";
            default -> throw new IllegalArgumentException("Unknown chapter.");
        };
    }
}
