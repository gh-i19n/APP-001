package org.i19n.eventorch.modules.briefauthoring.domain;

import java.util.List;
import static org.i19n.eventorch.modules.briefauthoring.domain.BriefField.*;

/** One document outline for copied text, source snapshots, PDF and DOCX. */
public enum BriefSection {
    OVERVIEW("Event overview and strategic context", EVENT_NAME, EVENT_KIND, HOST, BACKGROUND, PURPOSE, TIMING, START_DATE, END_DATE, TIMEZONE),
    OUTCOMES("Objectives and measures of success", SUCCESS, CORE_MESSAGES),
    AUDIENCE_PROFILE("Audience and guest experience", AUDIENCE, AUDIENCE_NEEDS, ATTENDANCE, ONSITE_COUNT, ONLINE_COUNT, EXPERIENCE, ACCESSIBILITY),
    PROGRAMME_CONTENT("Programme and contributors", PROGRAMME, SPEAKERS),
    LOGISTICS("Venue spaces and logistics", VENUE, CITY, COUNTRY, SPACES, CATERING, ACCOMMODATION, TRANSPORT),
    SCOPE("Scope and deliverables", INCLUSIONS, EXCLUSIONS, DELIVERABLES),
    ENGAGEMENT("Brand communications and partnerships", BRANDING, COMMUNICATIONS, REGISTRATION, PARTNERS),
    TECHNOLOGY("Production and technology", PRODUCTION),
    COMMERCIAL("Budget and commercial controls", BUDGET, CURRENCY, BUDGET_NOTES, BUDGET_BREAKDOWN, COMMERCIAL_CONTROLS),
    GOVERNANCE_PLAN("Governance responsibilities and milestones", STAKEHOLDERS, GOVERNANCE, DEADLINES),
    RESPONSIBLE_DELIVERY("Risk contingency and responsible delivery", RISKS, CONTINGENCIES, PRIVACY, SUSTAINABILITY),
    REVIEW("Evaluation assumptions and open decisions", EVALUATION, ASSUMPTIONS, OPEN_DECISIONS, CONFLICTS);

    public final String title;
    public final List<BriefField> fields;

    BriefSection(String title, BriefField... fields) {
        this.title = title;
        this.fields = List.of(fields);
    }
}
