package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.extraction.model.BigIdea;

import java.util.List;

public record BigIdeaResponse(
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
    AudienceTransformationResponse audienceTransformation,

    // Experience principles
    List<ExperiencePrincipleResponse> experiencePrinciples,

    // Application guide
    ApplicationGuideResponse applicationGuide,

    // Visual direction
    VisualDirectionResponse visualDirection,

    // AI metadata
    AiMetadataResponse aiMetadata
) {
    public record AudienceTransformationResponse(
        String thinkBefore, String thinkAfter,
        String feelBefore, String feelAfter,
        String doBefore, String doAfter
    ) {}

    public record ExperiencePrincipleResponse(
        String title,
        String description,
        String planningImplication
    ) {}

    public record ApplicationGuideResponse(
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

    public record VisualDirectionResponse(
        String toneOfVoice,
        List<String> keyWords,
        List<String> visualMetaphors,
        String stageDirection,
        List<String> thingsToAvoid,
        String brandGuardrails
    ) {}

    public record AiMetadataResponse(
        Integer confidenceScore,
        List<String> assumptions,
        List<String> warnings,
        List<String> missingInputs
    ) {}

    public static BigIdeaResponse from(BigIdea bigIdea) {
        AudienceTransformationResponse transformation = null;
        if (bigIdea.audienceTransformation() != null) {
            BigIdea.AudienceTransformation at = bigIdea.audienceTransformation();
            transformation = new AudienceTransformationResponse(
                at.thinkBefore(), at.thinkAfter(),
                at.feelBefore(), at.feelAfter(),
                at.doBefore(), at.doAfter()
            );
        }

        List<ExperiencePrincipleResponse> principles = null;
        if (bigIdea.experiencePrinciples() != null) {
            principles = bigIdea.experiencePrinciples().stream()
                .map(p -> new ExperiencePrincipleResponse(
                    p.title(), p.description(), p.planningImplication()))
                .toList();
        }

        ApplicationGuideResponse guide = null;
        if (bigIdea.applicationGuide() != null) {
            BigIdea.ApplicationGuide ag = bigIdea.applicationGuide();
            guide = new ApplicationGuideResponse(
                ag.openingKeynote(),
                ag.agenda(),
                ag.workshops(),
                ag.networking(),
                ag.awards(),
                ag.visualDesign(),
                ag.postEvent(),
                ag.preEventCommunication(),
                ag.arrivalMoment(),
                ag.leadershipContent(),
                ag.closingMoment(),
                ag.clientCommitment()
            );
        }

        VisualDirectionResponse visual = null;
        if (bigIdea.visualDirection() != null) {
            BigIdea.VisualDirection vd = bigIdea.visualDirection();
            visual = new VisualDirectionResponse(
                vd.toneOfVoice(),
                vd.keyWords(),
                vd.visualMetaphors(),
                vd.stageDirection(),
                vd.thingsToAvoid(),
                vd.brandGuardrails()
            );
        }

        AiMetadataResponse aiMeta = null;
        if (bigIdea.aiMetadata() != null) {
            BigIdea.AiMetadata am = bigIdea.aiMetadata();
            aiMeta = new AiMetadataResponse(
                am.confidenceScore(),
                am.assumptions(),
                am.warnings(),
                am.missingInputs()
            );
        }

        return new BigIdeaResponse(
            bigIdea.status(),
            bigIdea.version(),
            bigIdea.generatedAt(),
            bigIdea.lockedSections(),
            bigIdea.businessObjective(),
            bigIdea.businessContext(),
            bigIdea.strategicPriority(),
            bigIdea.primaryAudience(),
            bigIdea.currentAudienceState(),
            bigIdea.desiredAudienceState(),
            bigIdea.strategicTension(),
            bigIdea.audienceInsight(),
            bigIdea.singleMindedProposition(),
            bigIdea.bigIdea(),
            bigIdea.theme(),
            bigIdea.tagline(),
            bigIdea.keyMessage(),
            bigIdea.rationale(),
            bigIdea.organizationalRelevance(),
            bigIdea.distinctiveness(),
            transformation,
            principles,
            guide,
            visual,
            aiMeta
        );
    }
}
