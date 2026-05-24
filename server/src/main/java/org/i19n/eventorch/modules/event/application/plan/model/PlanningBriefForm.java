package org.i19n.eventorch.modules.event.application.plan.model;

import java.util.List;

public record PlanningBriefForm(
    String phase,
    List<PlanningBriefSection> sections
) {
    public PlanningBriefForm {
        phase = phase == null ? "PLANNING" : phase;
        sections = sections == null ? List.of() : List.copyOf(sections);
    }
}
