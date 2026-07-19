"use client";

import { useParams } from "next/navigation";
import { StageGateView } from "../lifecycle/stage-gate-view";
import { ClientApprovalGate } from "../lifecycle/client-approval-gate";
import { ConceptBudgetEstimate } from "./concept-budget-estimate";

export function ConceptApprovalView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  return (
    <StageGateView
      description="Your client reviews and approves the event concept here before you move into coordination. The budget estimate below must be accepted first — it travels with the concept package."
      gateOwner="Client"
      gatePanel={
        eventId ? (
          <div className="space-y-5">
            <ConceptBudgetEstimate eventId={eventId} />
            <ClientApprovalGate
              eventId={eventId}
              requestTitle="Approve the event concept"
              subjectType="EVENT_PLAN"
            />
          </div>
        ) : null
      }
      stage="concept"
      title="Concept Approval"
    />
  );
}
