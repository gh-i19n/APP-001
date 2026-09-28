package org.i19n.eventorch.modules.event.intake.application.extraction.model;

import com.fasterxml.jackson.annotation.JsonAlias;
import com.fasterxml.jackson.annotation.JsonIgnoreProperties;

import java.math.BigDecimal;
import java.util.List;

/**
 * {@code services} was removed (folded into {@link Scope#inclusions()} —
 * the two fields described the same content twice). ignoreUnknown guards
 * deserializing older stored drafts/versions that still have a "services"
 * key; that content is not recovered, just no longer read.
 */
@JsonIgnoreProperties(ignoreUnknown = true)
public record CorporateEventNormalization(
        EventIdentity eventIdentity,
        Objectives objectives,
        Audience audience,
        List<StakeholderGroup> stakeholders,
        VenueAndSpaces venueAndSpaces,
        Programme programme,
        Scope scope,
        Budget budget,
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
        @JsonAlias("missingFields") List<ClarificationQuestionItem> clarificationQuestions,
        List<ContradictionItem> contradictions,
        BigDecimal overallConfidence) {

    public static CorporateEventNormalization empty() {
        return new CorporateEventNormalization(
                null, null, null, List.of(), null, null, null, null,
                null, null, null, null, null, null, null, null, null, null,
                List.of(), List.of(), List.of(), null);
    }

    public record EventIdentity(
            String eventName, String hostOrganisation, List<String> dates,
            String duration, String eventType, String timezone) {
    }

    public record Objectives(
            String primaryObjective, List<String> secondaryObjectives,
            List<String> kpis, String successCriteria) {
    }

    public record Audience(
            String attendanceRange,
            String audienceProfile, List<String> audienceSegments,
            List<AudienceBreakdownItem> breakdown,
            Integer onsitePlanningCount,
            Integer onlinePlanningCount,
            Integer totalReach,
            String language, String demographics) {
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

            onsitePlanningCount = derivedOnsite;
            onlinePlanningCount = derivedOnline;
            totalReach = derivedReach;
        }

        public boolean hasBreakdown() {
            return breakdown != null && !breakdown.isEmpty();
        }

        /**
         * The canonical planning attendance = total on-site headcount. It is the
         * on-site roll-up (ONSITE+SUPPORT+HYBRID) when a breakdown exists, and
         * the flat on-site figure otherwise — both carried by
         * {@code onsitePlanningCount}. This is what the event's attendeeCount
         * mirrors, so the two never disagree on what "attendees" means. Online
         * reach stays derived on the breakdown (onlinePlanningCount / totalReach),
         * surfaced alongside it in the UOB audience section.
         */
        public Integer planningAttendance() {
            return onsitePlanningCount;
        }
    }

    public record AudienceBreakdownItem(
            String label,
            Integer count,
            String mode,
            List<String> planningUses) {
        public AudienceBreakdownItem {
            mode = normalizeAudienceMode(mode);
            planningUses = planningUses != null ? List.copyOf(planningUses) : List.of();
        }
    }

    private static String normalizeAudienceMode(String mode) {
        if (mode == null || mode.isBlank())
            return "ONSITE";
        String normalized = mode.trim().toUpperCase().replace('-', '_').replace(' ', '_');
        if (normalized.contains("ONLINE") || normalized.contains("VIRTUAL") || normalized.contains("DIGITAL")) {
            return "ONLINE";
        }
        if (normalized.contains("HYBRID"))
            return "HYBRID";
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
            List<String> modes) {
        if (items == null || items.isEmpty())
            return null;
        int total = items.stream()
                .filter(item -> item != null && item.count() != null)
                .filter(item -> modes.contains(item.mode()))
                .mapToInt(AudienceBreakdownItem::count)
                .sum();
        return total > 0 ? total : null;
    }

    private static Integer sumAllCounts(List<AudienceBreakdownItem> items) {
        if (items == null || items.isEmpty())
            return null;
        int total = items.stream()
                .filter(item -> item != null && item.count() != null)
                .mapToInt(AudienceBreakdownItem::count)
                .sum();
        return total > 0 ? total : null;
    }

    public record StakeholderGroup(
            String role, String name, String organisation,
            String involvement, Boolean isDecisionMaker) {
    }

    public record VenueAndSpaces(
            String venueName, String venueAddress, String city, String country,
            List<String> requiredSpaces, String capacity, Boolean isConfirmed,
            String accessibilityNotes) {
    }

    public record Programme(
            String format, String duration, String startTime, String endTime,
            List<String> sessions, List<String> speakers, String agendaSummary) {
    }

    public record Scope(
            List<String> inclusions, List<String> exclusions, List<String> deliverables) {
    }

    public record Budget(
            BigDecimal total, String currency, List<String> categories,
            String notes, Boolean isInclusiveOfVat, String source) {
    }

    public record Communications(
            String internalStrategy, String externalStrategy,
            List<String> channels, String frequency,
            Boolean hasPreEventComms, Boolean hasPostEventComms) {
    }

    public record Registration(
            String platform, Integer expectedRegistrations,
            String openingDate, String closingDate,
            Boolean hasWaitlist, Boolean requiresApproval) {
    }

    public record AccessibilityAndInclusion(
            Boolean hasWheelchairAccess, Boolean hasSignLanguage,
            Boolean hasQuietRoom, Boolean hasPrayerRoom,
            String dietaryAccommodation, String additionalRequirements) {
    }

    public record Catering(
            String style, List<String> meals, Boolean hasDietaryOptions,
            Boolean hasAllergenLabelling, String beverageService,
            Boolean requiresExternalCaterer) {
    }

    public record Accommodation(
            int roomsRequired, String preferredHotel, String checkInDate,
            String checkOutDate, Boolean hasGroupRate, Boolean requiresBlockBooking) {
    }

    public record TransportAndLogistics(
            Boolean requiresAirportTransfers, Boolean requiresShuttleService,
            Boolean requiresParking, String logisticsNotes) {
    }

    public record AvProductionAndTechnology(
            Boolean requiresStage, Boolean requiresSoundSystem,
            Boolean requiresLighting, Boolean requiresProjection,
            Boolean requiresStreaming, Boolean requiresInterpretation,
            Boolean requiresRecording, String technicalNotes) {
    }

    public record BrandingAndSignage(
            Boolean requiresEventBranding, Boolean requiresWayfinding,
            Boolean requiresDigitalSignage, Boolean requiresPrintMaterials,
            Boolean requiresSponsorBranding, List<String> brandingAssets) {
    }

    public record Sustainability(
            Boolean hasSustainabilityPolicy, Boolean requiresCarbonReporting,
            Boolean hasWasteReductionPlan, Boolean prefersLocalSuppliers,
            String sustainabilityNotes) {
    }

    public record ComplianceAndGovernance(
            Boolean requiresDataProtection, Boolean requiresInsurance,
            Boolean requiresHealthAndSafety, Boolean requiresRiskAssessment,
            Boolean requiresLicensing, Boolean requiresAccessibilityCompliance,
            String governanceNotes) {
    }

    public record AssumptionItem(
            String assumption, String basis, boolean needsReview,
            String fieldPath, String proposedValue) {
        public AssumptionItem(String assumption, String basis, boolean needsReview) {
            this(assumption, basis, needsReview, null, null);
        }
    }

    public record ClarificationQuestionItem(
            String fieldPath, String phase, String severity,
            String question) {
    }

    public record ContradictionItem(
            String field1, String value1, String field2,
            String value2, String resolution) {
    }
}
