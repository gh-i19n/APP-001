package org.i19n.eventorch.modules.event.planning.application.port;

import org.i19n.eventorch.modules.event.planning.domain.planning.PlanPatch;

public interface PlanPatchPort {
    PlanPatch savePatch(PlanPatch patch);
}
