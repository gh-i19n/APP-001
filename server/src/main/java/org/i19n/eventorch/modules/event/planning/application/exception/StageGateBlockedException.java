package org.i19n.eventorch.modules.event.planning.application.exception;

import java.util.List;

public class StageGateBlockedException extends RuntimeException {

    private final transient List<String> unmetRequirements;

    public StageGateBlockedException(List<String> unmetRequirements) {
        super(unmetRequirements.size() + " requirement(s) unmet: "
            + String.join(", ", unmetRequirements));
        this.unmetRequirements = unmetRequirements;
    }

    public List<String> getUnmetRequirements() {
        return unmetRequirements;
    }
}
