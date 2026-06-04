package org.i19n.eventorch.modules.event.application.extraction.model;

public record BigIdea(
    String businessObjective,
    String bigIdea,
    String theme,
    String tagline,
    String rationale,
    ApplicationGuide applicationGuide
) {
    public record ApplicationGuide(
        String openingKeynote,
        String agenda,
        String workshops,
        String networking,
        String awards,
        String visualDesign,
        String postEvent
    ) {}
}
