"use client";

import { StageGateView } from "../lifecycle/stage-gate-view";

export function ConceptApprovalView() {
  return (
    <StageGateView
      description="The Concept gate: the client approves the defined, understood event concept before coordination begins."
      gateOwner="Client"
      stage="concept"
      title="Concept Approval"
    />
  );
}
