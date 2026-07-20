"use client";

import { StageGateView } from "../lifecycle/stage-gate-view";

export function CoordinationReadinessView() {
  return (
    <StageGateView
      description="Before coordination begins, make sure the plan is solid — scope, who owns what, operations, and budget."
      stage="coordination"
      title="Readiness"
    />
  );
}
