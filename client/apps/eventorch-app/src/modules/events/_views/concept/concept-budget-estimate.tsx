"use client";

import {
  useApproveBudgetEstimate,
  useBudgetEstimate,
  useGenerateBudgetEstimate,
  useResolveUncatalogued,
  useUpdateBudgetEstimate,
} from "../../hooks/use-budget-estimate";
import { useBudget } from "../../hooks/use-budget";
import { useWorkstreams } from "../../hooks/use-corporate-plan";
import { BudgetEstimatePanel } from "../coordination/budget-builder/budget-estimate-panel";
import { ApprovalPipelineStep, type ApprovalStepState } from "./approval-pipeline-step";

interface ConceptBudgetEstimateProps {
  readonly eventId: string;
  readonly stepNumber: number;
  readonly state: ApprovalStepState;
}

/**
 * The budget estimate's home surface: the Concept Approval page. The estimate
 * is a Concept-stage feasibility check (estimated cost vs the client's
 * budget) and its approval gates sending the concept to the client — so it
 * lives beside the approval gate. The Coordination Budget page shows only a
 * collapsed reference to it (BudgetEstimateReference).
 */
export function ConceptBudgetEstimate({
  eventId,
  stepNumber,
  state,
}: ConceptBudgetEstimateProps) {
  const { data: budget } = useBudget(eventId);
  const { data: estimate, isLoading } = useBudgetEstimate(eventId);
  const generate = useGenerateBudgetEstimate(eventId);
  const update = useUpdateBudgetEstimate(eventId);
  const approve = useApproveBudgetEstimate(eventId);
  const resolveUncatalogued = useResolveUncatalogued(eventId);
  // The estimate knows its own plan; a one-off service needs a lane from it.
  const { data: workstreams = [] } = useWorkstreams(estimate?.planId);

  const currency = budget?.currency ?? "GBP";
  const isApproved = estimate?.status === "APPROVED";
  const statusLabel = isApproved
    ? "Accepted"
    : estimate?.status === "GENERATED"
      ? "Generated"
      : estimate?.status === "DRAFT"
        ? "Edited draft"
        : "Not started";

  return (
    <ApprovalPipelineStep
      state={state}
      statusLabel={statusLabel}
      stepNumber={stepNumber}
      subtitle="An AI-derived estimate from the confirmed brief — advisory, it never changes your set total."
      title="Budget estimate"
    >
      <BudgetEstimatePanel
        currency={currency}
        estimate={estimate ?? null}
        isApproving={approve.isPending}
        isGenerating={generate.isPending}
        isLoading={isLoading}
        isResolvingUncatalogued={resolveUncatalogued.isPending}
        isSaving={update.isPending}
        workstreams={workstreams.map((lane) => ({
          code: lane.workstreamCode ?? lane.id,
          name: lane.name,
        }))}
        onResolveUncatalogued={(itemId, payload) =>
          resolveUncatalogued.mutate({ itemId, payload })
        }
        onApprove={() => approve.mutate(undefined)}
        onGenerate={(contingencyRate) => generate.mutate(contingencyRate)}
        onSaveLines={(lines) =>
          update.mutate({
            lines,
            assumptions: estimate?.draft.assumptions ?? [],
            factorsConsidered: estimate?.draft.factorsConsidered ?? [],
            overallConfidence: estimate?.draft.overallConfidence ?? null,
            currency: estimate?.draft.currency ?? currency,
            // Carried through deliberately: a line edit must not discard the
            // record of scope the catalog could not cover, or the acceptance
            // gate would silently unblock.
            uncatalogued: estimate?.draft.uncatalogued ?? [],
          })
        }
        showHeader={false}
      />
    </ApprovalPipelineStep>
  );
}
