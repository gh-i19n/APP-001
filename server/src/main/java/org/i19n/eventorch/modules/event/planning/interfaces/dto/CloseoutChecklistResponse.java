package org.i19n.eventorch.modules.event.planning.interfaces.dto;

import org.i19n.eventorch.modules.event.planning.application.extraction.CloseoutChecklistEvaluator;

import java.util.List;

public record CloseoutChecklistResponse(
    List<ChecklistItem> items,
    int completedCount,
    int totalCount
) {
    public record ChecklistItem(
        String id,
        String label,
        boolean complete,
        String detail,
        String route
    ) {}

    public static CloseoutChecklistResponse from(
        CloseoutChecklistEvaluator.ChecklistReport report
    ) {
        return new CloseoutChecklistResponse(
            report.items().stream()
                .map(item -> new ChecklistItem(
                    item.id(), item.label(), item.complete(),
                    item.detail(), item.route()))
                .toList(),
            report.completedCount(),
            report.totalCount()
        );
    }
}
