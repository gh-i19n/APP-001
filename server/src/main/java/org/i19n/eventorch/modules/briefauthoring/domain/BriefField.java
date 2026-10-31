package org.i19n.eventorch.modules.briefauthoring.domain;

import java.util.Arrays;

/** Event Brief v1 taxonomy. Corporate planning is an adapter, not the authoring format. */
public enum BriefField {
    EVENT_NAME("eventName", 1, "Working title", "eventIdentity.eventName"),
    EVENT_KIND("eventKind", 1, "Kind of event", "eventIdentity.eventType"),
    HOST("host", 1, "Host or organization", "eventIdentity.hostOrganisation"),
    PURPOSE("purpose", 1, "Purpose and desired outcome", "objectives.primaryObjective"),
    SUCCESS("success", 1, "Measures of success", "objectives.successCriteria"),
    TIMING("timing", 1, "Preferred timing and duration", "eventIdentity.duration"),
    START_DATE("startDate", 1, "Start date (YYYY-MM-DD, if decided)", "startDate"),
    END_DATE("endDate", 1, "End date (YYYY-MM-DD, if decided)", "endDate"),
    TIMEZONE("timezone", 1, "Timezone (if decided)", "eventIdentity.timezone"),
    AUDIENCE("audience", 2, "Audience and participation mode", "audience.audienceProfile"),
    ATTENDANCE("attendance", 2, "Attendance estimate or range", "audience.attendanceRange"),
    ONSITE_COUNT("onsiteCount", 2, "Onsite planning count (if decided)", "audience.onsitePlanningCount"),
    ONLINE_COUNT("onlineCount", 2, "Online planning count (if decided)", "audience.onlinePlanningCount"),
    EXPERIENCE("experience", 2, "Desired experience, tone and brand", "brandingAndSignage.brandingAssets"),
    STAKEHOLDERS("stakeholders", 2, "Stakeholders and decision makers", "stakeholders"),
    PROGRAMME("programme", 3, "Format and programme", "programme.agendaSummary"),
    INCLUSIONS("inclusions", 3, "Included work", "scope.inclusions"),
    EXCLUSIONS("exclusions", 3, "Excluded work", "scope.exclusions"),
    DELIVERABLES("deliverables", 3, "Expected deliverables", "scope.deliverables"),
    VENUE("venue", 3, "Venue or required spaces", "venueAndSpaces.venueName"),
    CITY("city", 3, "City", "venueAndSpaces.city"),
    COUNTRY("country", 3, "Country", "venueAndSpaces.country"),
    PRODUCTION("production", 3, "Production and technology", "avProductionAndTechnology.technicalNotes"),
    COMMUNICATIONS("communications", 3, "Communications", "communications.externalStrategy"),
    REGISTRATION("registration", 3, "Registration and guest access", "registration.platform"),
    BUDGET("budget", 4, "Planning budget amount (if decided)", "budget.total"),
    CURRENCY("currency", 4, "Budget currency (ISO code)", "budget.currency"),
    BUDGET_NOTES("budgetNotes", 4, "Budget range, inclusions and assumptions", "budget.notes"),
    DEADLINES("deadlines", 4, "Deadlines and delivery constraints", "complianceAndGovernance.governanceNotes"),
    GOVERNANCE("governance", 4, "Responsibilities and approvals", "complianceAndGovernance.governanceNotes"),
    ACCESSIBILITY("accessibility", 4, "Accessibility and inclusion", "accessibilityAndInclusion.additionalRequirements"),
    CATERING("catering", 4, "Catering and dietary requirements", "catering.style"),
    ACCOMMODATION("accommodation", 4, "Accommodation requirements", "accommodation.preferredHotel"),
    TRANSPORT("transport", 4, "Transport and logistics", "transportAndLogistics.logisticsNotes"),
    SUSTAINABILITY("sustainability", 4, "Sustainability requirements", "sustainability.sustainabilityNotes");

    public final String key;
    public final int chapter;
    public final String label;
    public final String planningPath;

    BriefField(String key, int chapter, String label, String planningPath) {
        this.key = key; this.chapter = chapter; this.label = label; this.planningPath = planningPath;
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
