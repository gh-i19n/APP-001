"use client";

import {
  Alert,
  AlertDescription,
  AlertTitle,
} from "@eventorch/ui/components/alert";
import { Button } from "@eventorch/ui/components/button";
import { Checkbox } from "@eventorch/ui/components/checkbox";
import { Input } from "@eventorch/ui/components/input";
import { Label } from "@eventorch/ui/components/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useEffect, useMemo, useState } from "react";
import { useGeneratePlanMutation } from "../../hooks/use-plan-engine";
import type { EventBlueprint, PlanComplexity } from "../../types/orchestration";
import type { PlanGenerationApiResult } from "../../services/plan-engine.service";
import { PlanEngineSummary } from "./plan-engine-summary";

interface PlanEngineGeneratorProperties {
  readonly blueprint: EventBlueprint;
  readonly eventId: string;
}

const complexityOptions: ReadonlyArray<{
  readonly value: PlanComplexity;
  readonly label: string;
}> = [
  { value: "SIMPLE", label: "Simple" },
  { value: "STANDARD", label: "Standard" },
  { value: "COMPREHENSIVE", label: "Comprehensive" },
];

const getInitialAttendeeCount = (blueprint: EventBlueprint): string => {
  if (blueprint.fallbackFields.includes("expectedAttendance")) return "";

  return String(Math.max(blueprint.expectedAttendance, 1));
};

interface ApiErrorBody {
  readonly message?: unknown;
}

interface HttpErrorLike {
  readonly code?: unknown;
  readonly response?: {
    readonly status?: unknown;
    readonly data?: ApiErrorBody;
  };
}

function isHttpErrorLike(error: unknown): error is HttpErrorLike {
  return typeof error === "object" && error !== null;
}

function getFriendlyError(error: unknown): string {
  if (isHttpErrorLike(error)) {
    const status =
      typeof error.response?.status === "number" ? error.response.status : null;
    const backendMessage =
      typeof error.response?.data?.message === "string"
        ? error.response.data.message
        : null;
    const code = String(error.code ?? "");

    if (code === "ERR_NETWORK" || code === "ECONNABORTED") {
      return "The API server is unreachable. Confirm the backend is running on the configured API URL, then try again.";
    }

    if (status === 401 || status === 403) {
      return "Your session could not authorize this request. Sign in again, then retry plan generation.";
    }

    if (status === 404) {
      return "The backend does not expose the Plan Engine endpoint yet. Restart the backend with the latest server code.";
    }

    if (status === 422 && backendMessage) {
      return backendMessage;
    }

    if (status !== null) {
      return "The API rejected plan generation. Refresh the event and try again.";
    }
  }

  if (error instanceof Error && error.message.trim()) {
    return "Plan generation failed. Review the event status and try again.";
  }
  return "Plan generation failed. Review the event status and try again.";
}

export function PlanEngineGenerator({
  blueprint,
  eventId,
}: PlanEngineGeneratorProperties) {
  const generatePlan = useGeneratePlanMutation();
  const [attendeeCount, setAttendeeCount] = useState(
    getInitialAttendeeCount(blueprint),
  );
  const [attendeeCountTouched, setAttendeeCountTouched] = useState(false);
  const [complexity, setComplexity] = useState<PlanComplexity>("STANDARD");
  const [includeBudgetEstimates, setIncludeBudgetEstimates] = useState(true);
  const [result, setResult] = useState<PlanGenerationApiResult | null>(null);

  const isLocked = blueprint.status !== "PLANNING";

  useEffect(() => {
    if (!attendeeCountTouched) {
      setAttendeeCount(getInitialAttendeeCount(blueprint));
    }
  }, [attendeeCountTouched, blueprint]);

  const parsedAttendeeCount = useMemo(() => {
    const parsed = Number(attendeeCount);
    return Number.isFinite(parsed) && parsed > 0 ? Math.floor(parsed) : null;
  }, [attendeeCount]);
  const canGenerate =
    !isLocked && parsedAttendeeCount !== null && !generatePlan.isPending;

  const handleGenerate = () => {
    if (!canGenerate || parsedAttendeeCount === null) return;
    generatePlan.mutate(
      {
        eventId,
        data: {
          attendeeCount: parsedAttendeeCount,
          complexity,
          includeBudgetEstimates,
        },
      },
      {
        onSuccess: (data) => {
          setResult(data);
        },
      },
    );
  };

  return (
    <section
      aria-labelledby="plan-engine-generator-title"
      className="border-y border-border bg-transparent"
    >
      <div className="flex flex-wrap items-start justify-between gap-4 border-b border-border px-4 py-4 sm:px-6">
        <div>
          <p className="font-mono text-xs font-semibold uppercase text-muted-foreground">
            Plan Engine
          </p>
          <h2
            className="mt-1 text-lg font-semibold text-foreground"
            id="plan-engine-generator-title"
          >
            Generate service blueprint
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Create the initial services, dependencies, and budget estimates for
            this event.
          </p>
        </div>
        <Button disabled={!canGenerate} onClick={handleGenerate} type="button">
          <Icon
            name={generatePlan.isPending ? "RefreshCw" : "LucideSparkles"}
            size={16}
          />
          {generatePlan.isPending ? "Generating" : "Generate plan"}
        </Button>
      </div>

      <div className="grid md:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto]">
        <div className="grid gap-2 border-b border-border px-4 py-4 md:border-b-0 md:border-r sm:px-6">
          <Label
            className="text-xs font-semibold uppercase text-muted-foreground"
            htmlFor="plan-engine-attendees"
          >
            Attendees
          </Label>
          <Input
            className="bg-card shadow-none border-none"
            id="plan-engine-attendees"
            min={1}
            onChange={(event) => {
              setAttendeeCountTouched(true);
              setAttendeeCount(event.target.value);
            }}
            type="number"
            value={attendeeCount}
          />
        </div>

        <div className="grid gap-2 border-b border-border px-4 py-4 md:border-b-0 md:border-r sm:px-6">
          <Label
            className="text-xs font-semibold uppercase text-muted-foreground"
            htmlFor="plan-engine-complexity"
          >
            Complexity
          </Label>
          <Select
            onValueChange={(value) => setComplexity(value as PlanComplexity)}
            value={complexity}
          >
            <SelectTrigger
              className="w-full h-10! bg-card shadow-none border-none"
              id="plan-engine-complexity"
            >
              <SelectValue placeholder="Select complexity" />
            </SelectTrigger>
            <SelectContent className={`bg-background`}>
              {complexityOptions.map((option) => (
                <SelectItem key={option.value} value={option.value}>
                  {option.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <Label className="flex items-center gap-3 px-4 py-4 text-sm font-medium sm:px-6">
          <Checkbox
            checked={includeBudgetEstimates}
            onCheckedChange={(checked) =>
              setIncludeBudgetEstimates(checked === true)
            }
          />
          Budget estimates
        </Label>
      </div>

      {isLocked ? (
        <Alert className="mx-4 mb-4 mt-0 sm:mx-6" variant="destructive">
          <AlertTitle>Blueprint locked</AlertTitle>
          <AlertDescription>
            Move the event back to planning before generating a new service
            plan.
          </AlertDescription>
        </Alert>
      ) : null}

      {parsedAttendeeCount === null ? (
        <Alert className="mx-4 mb-4 mt-0 sm:mx-6" variant="destructive">
          <AlertTitle>Attendee count required</AlertTitle>
          <AlertDescription>
            Enter at least one attendee before generating the plan.
          </AlertDescription>
        </Alert>
      ) : null}

      {generatePlan.isError ? (
        <Alert className="mx-4 mb-4 mt-0 sm:mx-6" variant="destructive">
          <AlertTitle>Unable to generate plan</AlertTitle>
          <AlertDescription>
            {getFriendlyError(generatePlan.error)}
          </AlertDescription>
        </Alert>
      ) : null}

      {result ? (
        <div className="border-t border-border px-4 py-4 sm:px-6">
          <PlanEngineSummary result={result} />
        </div>
      ) : null}
    </section>
  );
}
