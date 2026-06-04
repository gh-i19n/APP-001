package org.i19n.eventorch.modules.event.interfaces.dto;

import org.i19n.eventorch.modules.event.application.extraction.model.BigIdea;

public record BigIdeaResponse(
    String businessObjective,
    String bigIdea,
    String theme,
    String tagline,
    String rationale,
    ApplicationGuideResponse applicationGuide
) {
    public record ApplicationGuideResponse(
        String openingKeynote,
        String agenda,
        String workshops,
        String networking,
        String awards,
        String visualDesign,
        String postEvent
    ) {}

    public static BigIdeaResponse from(BigIdea bigIdea) {
        ApplicationGuideResponse guide = null;
        if (bigIdea.applicationGuide() != null) {
            guide = new ApplicationGuideResponse(
                bigIdea.applicationGuide().openingKeynote(),
                bigIdea.applicationGuide().agenda(),
                bigIdea.applicationGuide().workshops(),
                bigIdea.applicationGuide().networking(),
                bigIdea.applicationGuide().awards(),
                bigIdea.applicationGuide().visualDesign(),
                bigIdea.applicationGuide().postEvent()
            );
        }
        return new BigIdeaResponse(
            bigIdea.businessObjective(),
            bigIdea.bigIdea(),
            bigIdea.theme(),
            bigIdea.tagline(),
            bigIdea.rationale(),
            guide
        );
    }
}
