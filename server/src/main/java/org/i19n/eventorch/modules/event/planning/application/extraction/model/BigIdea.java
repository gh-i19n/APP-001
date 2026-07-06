package org.i19n.eventorch.modules.event.planning.application.extraction.model;

import java.util.List;

public record BigIdea(
    // Lifecycle
    String status,
    Integer version,
    String generatedAt,
    List<String> lockedSections,

    // Business context
    String businessObjective,
    String businessContext,
    String strategicPriority,

    // Audience
    String primaryAudience,
    String currentAudienceState,
    String desiredAudienceState,

    // Strategic foundation
    String strategicTension,
    String audienceInsight,
    String singleMindedProposition,
    String bigIdea,

    // Event-facing expression
    String theme,
    String tagline,
    String keyMessage,

    // Rationale
    String rationale,
    String organizationalRelevance,
    String distinctiveness,

    // Audience transformation
    AudienceTransformation audienceTransformation,

    // Experience principles
    List<ExperiencePrinciple> experiencePrinciples,

    // Application guide (expanded)
    ApplicationGuide applicationGuide,

    // Visual and verbal direction
    VisualDirection visualDirection,

    // AI metadata
    AiMetadata aiMetadata
) {
    public record AudienceTransformation(
        String thinkBefore, String thinkAfter,
        String feelBefore, String feelAfter,
        String doBefore, String doAfter
    ) {}

    public record ExperiencePrinciple(
        String title,
        String description,
        String planningImplication
    ) {}

    public record ApplicationGuide(
        String openingKeynote,
        String agenda,
        String workshops,
        String networking,
        String awards,
        String visualDesign,
        String postEvent,
        String preEventCommunication,
        String arrivalMoment,
        String leadershipContent,
        String closingMoment,
        String clientCommitment
    ) {}

    public record VisualDirection(
        String toneOfVoice,
        List<String> keyWords,
        List<String> visualMetaphors,
        String stageDirection,
        List<String> thingsToAvoid,
        String brandGuardrails
    ) {}

    public record AiMetadata(
        Integer confidenceScore,
        List<String> assumptions,
        List<String> warnings,
        List<String> missingInputs
    ) {}
}
