package org.i19n.eventorch.modules.event.intake.application.extraction.model;

import com.fasterxml.jackson.annotation.JsonAlias;

import java.math.BigDecimal;
import java.util.List;

public record CorporateEventNormalization(
    EventIdentity eventIdentity,
    Objectives objectives,
    Audience audience,
    List<StakeholderGroup> stakeholders,
    VenueAndSpaces venueAndSpaces,
    Programme programme,
    Budget budget,
    List<String> services,
    Communications communications,
    Registration registration,
    AccessibilityAndInclusion accessibilityAndInclusion,
    Catering catering,
    Accommodation accommodation,
    TransportAndLogistics transportAndLogistics,
    AvProductionAndTechnology avProductionAndTechnology,
    BrandingAndSignage brandingAndSignage,
    Sustainability sustainability,
    ComplianceAndGovernance complianceAndGovernance,
    List<AssumptionItem> assumptions,
    @JsonAlias("missingFields")
    List<ClarificationQuestionItem> clarificationQuestions,
    List<ContradictionItem> contradictions,
    BigDecimal overallConfidence
) {

    public static CorporateEventNormalization empty() {
        return new CorporateEventNormalization(
            null, null, null, List.of(), null, null, null, List.of(),
            null, null, null, null, null, null, null, null, null, null,
            List.of(), List.of(), List.of(), null
        );
    }

    public record EventIdentity(
        String eventName, String hostOrganisation, List<String> dates,
        String duration, String eventType, String timezone
    ) {}

    public record Objectives(
        String primaryObjective, List<String> secondaryObjectives,
        List<String> kpis, String successCriteria
    ) {}

    public record Audience(
        Integer expectedAttendance, String attendanceRange,
        String audienceProfile, List<String> audienceSegments,
        List<AudienceBreakdownItem> breakdown,
        Integer onsitePlanningCount,
        Integer onlinePlanningCount,
        Integer totalReach,
        String language, String demographics
    ) {
        public Audience {
            breakdown = breakdown != null ? List.copyOf(breakdown) : List.of();
            audienceSegments = audienceSegments != null ? List.copyOf(audienceSegments) : List.of();
            Integer derivedOnsite = onsitePlanningCount != null
                ? onsitePlanningCount
                : sumCountsForModes(breakdown, List.of("ONSITE", "SUPPORT", "HYBRID"));
            Integer derivedOnline = onlinePlanningCount != null
                ? onlinePlanningCount
                : sumCountsForModes(breakdown, List.of("ONLINE", "HYBRID"));
            Integer derivedReach = totalReach != null ? totalReach : sumAllCounts(breakdown);
            Integer derivedExpected = expectedAttendance != null
                ? expectedAttendance
                : primaryOnsiteAudienceCount(breakdown);

            onsitePlanningCount = derivedOnsite;
            onlinePlanningCount = derivedOnline;
            totalReach = derivedReach;
            expectedAttendance = derivedExpected;
        }

        public boolean hasBreakdown() {
            return breakdown != null && !breakdown.isEmpty();
        }

        public Audience(
            Integer expectedAttendance,
            String attendanceRange,
            String audienceProfile,
            List<String> audienceSegments,
            String language,
            String demographics
        ) {
            this(
                expectedAttendance,
                attendanceRange,
                audienceProfile,
                audienceSegments,
                List.of(),
                null,
                null,
                null,
                language,
                demographics
            );
        }
    }

    public record AudienceBreakdownItem(
        String label,
        Integer count,
        String mode,
        List<String> planningUses
    ) {
        public AudienceBreakdownItem {
            mode = normalizeAudienceMode(mode);
            planningUses = planningUses != null ? List.copyOf(planningUses) : List.of();
        }
    }

    private static String normalizeAudienceMode(String mode) {
        if (mode == null || mode.isBlank()) return "ONSITE";
        String normalized = mode.trim().toUpperCase().replace('-', '_').replace(' ', '_');
        if (normalized.contains("ONLINE") || normalized.contains("VIRTUAL") || normalized.contains("DIGITAL")) {
            return "ONLINE";
        }
        if (normalized.contains("HYBRID")) return "HYBRID";
        if (normalized.contains("SUPPORT")
            || normalized.contains("CREW")
            || normalized.contains("PRODUCTION")
            || normalized.contains("SPEAKER")
            || normalized.contains("MEDIA")
            || normalized.contains("PARTNER")) {
            return "SUPPORT";
        }
        return "ONSITE";
    }

    private static Integer sumCountsForModes(
        List<AudienceBreakdownItem> items,
        List<String> modes
    ) {
        if (items == null || items.isEmpty()) return null;
        int total = items.stream()
            .filter(item -> item != null && item.count() != null)
            .filter(item -> modes.contains(item.mode()))
            .mapToInt(AudienceBreakdownItem::count)
            .sum();
        return total > 0 ? total : null;
    }

    private static Integer sumAllCounts(List<AudienceBreakdownItem> items) {
        if (items == null || items.isEmpty()) return null;
        int total = items.stream()
            .filter(item -> item != null && item.count() != null)
            .mapToInt(AudienceBreakdownItem::count)
            .sum();
        return total > 0 ? total : null;
    }

    private static Integer primaryOnsiteAudienceCount(List<AudienceBreakdownItem> items) {
        int index = primaryAudienceSegmentIndex(items);
        return index >= 0 ? items.get(index).count() : null;
    }

    /**
     * The segment that represents the event's primary in-person audience: the
     * first ONSITE segment with a count, falling back to the first non-ONLINE
     * segment with a count. This is the single selection rule shared by the
     * derivation in this record and the audience derivation calculator —
     * never reimplement it elsewhere.
     */
    public static int primaryAudienceSegmentIndex(List<AudienceBreakdownItem> items) {
        if (items == null || items.isEmpty()) return -1;
        int fallback = -1;
        for (int index = 0; index < items.size(); index++) {
            AudienceBreakdownItem item = items.get(index);
            if (item == null || item.count() == null) continue;
            if ("ONSITE".equals(item.mode())) return index;
            if (fallback < 0 && !"ONLINE".equals(item.mode())) fallback = index;
        }
        return fallback;
    }

    public record StakeholderGroup(
        String role, String name, String organisation,
        String involvement, boolean isDecisionMaker
    ) {}

    public record VenueAndSpaces(
        String venueName, String venueAddress, String city, String country,
        List<String> requiredSpaces, String capacity, boolean isConfirmed,
        String accessibilityNotes
    ) {}

    public record Programme(
        String format, String duration, String startTime, String endTime,
        List<String> sessions, List<String> speakers, String agendaSummary
    ) {}

    public record Budget(
        Double total, String currency, List<String> categories,
        String notes, boolean isInclusiveOfVat, String source
    ) {}

    public record Communications(
        String internalStrategy, String externalStrategy,
        List<String> channels, String frequency,
        boolean hasPreEventComms, boolean hasPostEventComms
    ) {}

    public record Registration(
        String platform, Integer expectedRegistrations,
        String openingDate, String closingDate,
        boolean hasWaitlist, boolean requiresApproval
    ) {}

    public record AccessibilityAndInclusion(
        boolean hasWheelchairAccess, boolean hasSignLanguage,
        boolean hasQuietRoom, boolean hasPrayerRoom,
        String dietaryAccommodation, String additionalRequirements
    ) {}

    public record Catering(
        String style, List<String> meals, boolean hasDietaryOptions,
        boolean hasAllergenLabelling, String beverageService,
        boolean requiresExternalCaterer
    ) {}

    public record Accommodation(
        int roomsRequired, String preferredHotel, String checkInDate,
        String checkOutDate, boolean hasGroupRate, boolean requiresBlockBooking
    ) {}

    public record TransportAndLogistics(
        boolean requiresAirportTransfers, boolean requiresShuttleService,
        boolean requiresParking, String logisticsNotes
    ) {}

    public record AvProductionAndTechnology(
        boolean requiresStage, boolean requiresSoundSystem,
        boolean requiresLighting, boolean requiresProjection,
        boolean requiresStreaming, boolean requiresInterpretation,
        boolean requiresRecording, String technicalNotes
    ) {}

    public record BrandingAndSignage(
        boolean requiresEventBranding, boolean requiresWayfinding,
        boolean requiresDigitalSignage, boolean requiresPrintMaterials,
        boolean requiresSponsorBranding, List<String> brandingAssets
    ) {}

    public record Sustainability(
        boolean hasSustainabilityPolicy, boolean requiresCarbonReporting,
        boolean hasWasteReductionPlan, boolean prefersLocalSuppliers,
        String sustainabilityNotes
    ) {}

    public record ComplianceAndGovernance(
        boolean requiresDataProtection, boolean requiresInsurance,
        boolean requiresHealthAndSafety, boolean requiresRiskAssessment,
        boolean requiresLicensing, boolean requiresAccessibilityCompliance,
        String governanceNotes
    ) {}

    public record AssumptionItem(
        String assumption, String basis, boolean needsReview
    ) {}

    public record ClarificationQuestionItem(
        String fieldPath, String phase, String severity,
        String question
    ) {}

    public record ContradictionItem(
        String field1, String value1, String field2,
        String value2, String resolution
    ) {}
}
