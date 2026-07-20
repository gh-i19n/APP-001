package org.i19n.eventorch.modules.event.planning.application.extraction.model;

import java.util.List;

public record ObjectivePriorityDraft(List<Item> items) {
    public record Item(
        String text,
        String metric,
        String target,
        String measurementMethod,
        int priority
    ) {}
}
