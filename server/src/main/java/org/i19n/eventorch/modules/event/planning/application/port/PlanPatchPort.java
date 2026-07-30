package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.PlanPatch;
import java.util.List;
import java.util.UUID;

public interface PlanPatchPort {
    PlanPatch savePatch(PlanPatch patch);

    /** Returns all proposed patches for one planning issue. */
    List<PlanPatch> findByIssueId(UUID issueId);
}
