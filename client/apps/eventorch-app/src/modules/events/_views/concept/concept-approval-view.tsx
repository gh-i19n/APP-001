"use client";

import { useParams } from "next/navigation";
import { StageGateView } from "../lifecycle/stage-gate-view";
import { ConceptApprovalPipeline } from "./concept-approval-pipeline";
import { ConceptWorkflowContext } from "./concept-workflow-context";

export function ConceptApprovalView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  return (
    <StageGateView
      description="Your client reviews and approves the event concept here before you move into coordination."
      gatePanel={
        eventId ? (
          <>
            <ConceptWorkflowContext currentStep="client-approval" />
            <ConceptApprovalPipeline eventId={eventId} />
          </>
        ) : null
      }
      stage="concept"
      showLifecycleControls={false}
      title="Concept Approval"
    />
  );
}
