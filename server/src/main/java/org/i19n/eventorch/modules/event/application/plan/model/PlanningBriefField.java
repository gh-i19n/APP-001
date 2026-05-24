package org.i19n.eventorch.modules.event.application.plan.model;

public record PlanningBriefField(
    String key,
    String label,
    String value,
    String fieldType,
    boolean required,
    String sourceLabel,
    String sourceText
) {
    public PlanningBriefField {
        key = key == null ? "" : key;
        label = label == null ? "" : label;
        value = value == null ? "" : value;
        fieldType = fieldType == null ? "TEXT" : fieldType;
        sourceLabel = sourceLabel == null ? "" : sourceLabel;
        sourceText = sourceText == null ? "" : sourceText;
    }
}
