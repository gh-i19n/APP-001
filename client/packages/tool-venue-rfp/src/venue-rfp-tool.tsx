"use client";

import { lazy } from "react";
import type {
  WorkspaceTool,
  WorkspaceToolProps,
} from "@eventorch/tool-registry";
import type { VenueRequirements } from "./types";
import { WizardProvider } from "./context";
import { WizardProgress } from "./components/wizard-progress";
import { RequirementsStep } from "./components/requirements-step";
import { CandidatesStep } from "./components/candidates-step";
import { RfpStep } from "./components/rfp-step";
import { ProposalsStep } from "./components/proposals-step";
import { DecisionStep } from "./components/decision-step";
import { useWizard } from "./context";

function VenueRfpWizard({ serviceId, onBriefGenerated }: WorkspaceToolProps) {
  const { state } = useWizard();

  return (
    <div className="flex flex-col gap-6">
      <WizardProgress />

      <div className="min-h-0">
        {state.step === "requirements" && <RequirementsStep />}
        {state.step === "candidates" && <CandidatesStep />}
        {state.step === "rfp" && <RfpStep />}
        {state.step === "proposals" && <ProposalsStep />}
        {state.step === "decision" && (
          <DecisionStep
            serviceId={serviceId}
            onBriefGenerated={onBriefGenerated}
          />
        )}
      </div>
    </div>
  );
}

export function VenueRfpTool(props: WorkspaceToolProps) {
  return (
    <WizardProvider
      seed={props.initialData as Partial<VenueRequirements> | undefined}
    >
      <VenueRfpWizard {...props} />
    </WizardProvider>
  );
}

export const venueRfpTool: WorkspaceTool = {
  id: "venue-rfp",
  serviceCategories: ["VENUE_AND_SPACE"],
  component: lazy(() =>
    import("./venue-rfp-tool").then((m) => ({ default: m.VenueRfpTool })),
  ),
};
