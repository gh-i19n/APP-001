"use client";

import { useParams } from "next/navigation";
import { StageGateView } from "../lifecycle/stage-gate-view";
import { ClientApprovalGate } from "../lifecycle/client-approval-gate";

export function ConceptApprovalView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  return (
    <StageGateView
      description="The Concept gate: the client approves the defined, understood event concept before coordination begins."
      gateOwner="Client"
      gatePanel={
        eventId ? (
          <ClientApprovalGate
            eventId={eventId}
            requestTitle="Approve the event concept"
            subjectType="EVENT_PLAN"
          />
        ) : null
      }
      stage="concept"
      title="Concept Approval"
    />
  );
}
