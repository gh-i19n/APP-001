"use client";

import {
  useApproveBudgetEstimate,
  useBudgetEstimate,
  useGenerateBudgetEstimate,
  useUpdateBudgetEstimate,
} from "../../hooks/use-budget-estimate";
import { useBudget } from "../../hooks/use-budget";
import { BudgetEstimatePanel } from "../coordination/budget-builder/budget-estimate-panel";

interface ConceptBudgetEstimateProps {
  readonly eventId: string;
}

/**
 * The budget estimate's home surface: the Concept Approval page. The estimate
 * is a Concept-stage feasibility check (estimated cost vs the client's
 * budget) and its approval gates sending the concept to the client — so it
 * lives beside the approval gate. The Coordination Budget page shows only a
 * collapsed reference to it (BudgetEstimateReference).
 */
export function ConceptBudgetEstimate({ eventId }: ConceptBudgetEstimateProps) {
  const { data: budget } = useBudget(eventId);
  const { data: estimate, isLoading } = useBudgetEstimate(eventId);
  const generate = useGenerateBudgetEstimate(eventId);
  const update = useUpdateBudgetEstimate(eventId);
  const approve = useApproveBudgetEstimate(eventId);

  const currency = budget?.currency ?? "GBP";

  return (
    <BudgetEstimatePanel
      currency={currency}
      estimate={estimate ?? null}
      isApproving={approve.isPending}
      isGenerating={generate.isPending}
      isLoading={isLoading}
      isSaving={update.isPending}
      onApprove={() => approve.mutate(undefined)}
      onGenerate={() => generate.mutate(undefined)}
      onSaveLines={(lines) =>
        update.mutate({
          lines,
          assumptions: estimate?.draft.assumptions ?? [],
          factorsConsidered: estimate?.draft.factorsConsidered ?? [],
          overallConfidence: estimate?.draft.overallConfidence ?? null,
          currency: estimate?.draft.currency ?? currency,
        })
      }
    />
  );
}
