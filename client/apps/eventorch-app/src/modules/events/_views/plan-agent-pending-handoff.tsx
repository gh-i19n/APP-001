"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { useGeneratePlanMutation } from "../hooks/use-plan-engine";
import { useCreateEventMutation } from "../hooks/use-planner-event";
import {
  buildPlanAgentEventPayload,
  buildPlanAgentGeneratePayload,
  clearPendingPlanAgentDraft,
  readPendingPlanAgentDraft,
} from "../lib/plan-agent-pending-draft";
import type { PlanAgentDraft } from "../services/plan-engine.service";

const getErrorMessage = (error: unknown): string => {
  if (error instanceof Error && error.message.trim()) return error.message;
  return "Unable to generate the saved plan.";
};

export function PlanAgentPendingHandoff() {
  const router = useRouter();
  const createEvent = useCreateEventMutation();
  const generatePlan = useGeneratePlanMutation();
  const attemptedInitialRef = useRef(false);
  const startedRef = useRef(false);
  const [draft, setDraft] = useState<PlanAgentDraft | null>(null);
  const [error, setError] = useState<string | null>(null);

  const materializeDraft = useCallback(
    async (pendingDraft: PlanAgentDraft) => {
      if (startedRef.current) return;

      startedRef.current = true;
      setError(null);

      try {
        const createdEvent = await createEvent.mutateAsync(
          buildPlanAgentEventPayload(pendingDraft),
        );

        clearPendingPlanAgentDraft();

        await generatePlan.mutateAsync({
          eventId: createdEvent.id,
          data: buildPlanAgentGeneratePayload(pendingDraft),
        });

        router.push(`/events/${createdEvent.id}/planning`);
      } catch (handoffError) {
        startedRef.current = false;
        setError(getErrorMessage(handoffError));
      }
    },
    [createEvent, generatePlan, router],
  );

  useEffect(() => {
    const pendingDraft = readPendingPlanAgentDraft();
    setDraft(pendingDraft);

    if (pendingDraft && !attemptedInitialRef.current) {
      attemptedInitialRef.current = true;
      void materializeDraft(pendingDraft);
    }
  }, [materializeDraft]);

  if (!draft && !error) return null;

  const isWorking = createEvent.isPending || generatePlan.isPending;

  return (
    <div className="mb-4 rounded-lg border border-border bg-card px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <Icon
              className={
                isWorking ? "animate-spin text-primary" : "text-primary"
              }
              name={isWorking ? "RefreshCw" : "LucideSparkles"}
              size={16}
            />
            <p className="text-sm font-semibold text-foreground">
              {error ? "Saved plan needs attention" : "Generating saved plan"}
            </p>
            <Badge
              className="px-2 py-1"
              variant={error ? "warning" : "primary"}
            >
              Plan engine
            </Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">
            {error
              ? error
              : "Your public intake draft is being turned into an event and service plan."}
          </p>
        </div>

        {error ? (
          <div className="flex shrink-0 gap-2">
            <Button
              onClick={() => {
                const pendingDraft = readPendingPlanAgentDraft();
                setDraft(pendingDraft);
                if (pendingDraft) {
                  void materializeDraft(pendingDraft);
                }
              }}
              size="sm"
              variant="outline"
            >
              Retry
            </Button>
            <Button
              onClick={() => {
                clearPendingPlanAgentDraft();
                setDraft(null);
                setError(null);
              }}
              size="sm"
              variant="ghost"
            >
              Dismiss
            </Button>
          </div>
        ) : null}
      </div>
    </div>
  );
}
