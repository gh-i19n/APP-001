"use client";

import { StageGateView } from "../lifecycle/stage-gate-view";

export function CoordinationReadinessView() {
  return (
    <StageGateView
      description="Coordination Readiness: the readiness engine verifies the plan is deliverable — scope, accountability, operations, and commercials — before the baseline is governed by exception."
      gateOwner="Planner (readiness engine)"
      stage="coordination"
      title="Readiness"
    />
  );
}
