package org.i19n.eventorch.modules.event.planning.application.exception;

import java.util.List;

public class PlanNotReadyForApprovalException extends RuntimeException {

    private final transient List<String> incompleteItems;

    public PlanNotReadyForApprovalException(List<String> incompleteItems) {
        super(incompleteItems.size() + " checklist item(s) incomplete: "
            + String.join(", ", incompleteItems));
        this.incompleteItems = incompleteItems;
    }

    public List<String> getIncompleteItems() {
        return incompleteItems;
    }
}
