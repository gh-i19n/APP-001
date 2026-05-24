package org.i19n.eventorch.modules.event.application.plan.model;

import java.util.List;

public record PlanningBriefSection(
    String key,
    String title,
    String description,
    List<PlanningBriefField> fields
) {
    public PlanningBriefSection {
        key = key == null ? "" : key;
        title = title == null ? "" : title;
        description = description == null ? "" : description;
        fields = fields == null ? List.of() : List.copyOf(fields);
    }
}
