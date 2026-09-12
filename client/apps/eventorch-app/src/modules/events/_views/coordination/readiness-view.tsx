"use client";

import { StageGateView } from "../lifecycle/stage-gate-view";

export function CoordinationReadinessView() {
  return (
    <StageGateView
      description="Resolve the remaining planning requirements, then approve the delivery baseline and move the event into Control."
      stage="coordination"
      title="Readiness"
    />
  );
}
