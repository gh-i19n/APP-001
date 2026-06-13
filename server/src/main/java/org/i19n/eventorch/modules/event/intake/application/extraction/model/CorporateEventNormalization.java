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
        String language, String demographics
    ) {}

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
