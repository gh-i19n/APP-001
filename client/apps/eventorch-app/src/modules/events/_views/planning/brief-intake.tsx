"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card } from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams } from "next/navigation";
import Link from "next/link";
import { useState } from "react";
import { useProposePlanMutation } from "../../hooks/use-plan-engine";
import type { ProposePlanResult } from "../../services/plan-engine.service";
import { PlanningBriefFormView } from "./planning-brief-form";

export function BriefIntake() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const proposeMutation = useProposePlanMutation();
  const [brief, setBrief] = useState("");
  const [result, setResult] = useState<ProposePlanResult | null>(null);

  const handleGenerate = () => {
    if (!brief.trim()) return;
    setResult(null);
    proposeMutation.mutate(
      { eventId, data: { brief: brief.trim() } },
      { onSuccess: (data) => setResult(data) },
    );
  };

  return (
    <div className="space-y-5">
      <Card className="p-5">
        <h2 className="text-sm font-semibold text-foreground">
          Event brief
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Paste your event brief below. Eventorch will extract the details and propose a service plan.
        </p>
        <textarea
          className="mt-4 min-h-[200px] w-full resize-y rounded-md border border-border bg-muted/20 p-4 text-sm text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-ring"
          onChange={(e) => setBrief(e.target.value)}
          placeholder={`Product launch for TechCorp at Eko Hotel.
300 guests. 5M naira budget.

Agenda:
- 4pm Guest arrival
- 5pm Keynote
- 6pm Product demo
- 7pm Networking

Need: AV, stage, catering, media coverage.
Team: John (AV), Sarah (catering), Mike (stage).`}
          value={brief}
        />
        <Button
          className="mt-4"
          disabled={!brief.trim() || proposeMutation.isPending}
          onClick={handleGenerate}
          size="sm"
        >
          <Icon name="FileText" size={16} />
          {proposeMutation.isPending ? "Generating..." : "Generate from brief"}
        </Button>
        {proposeMutation.isError ? (
          <p className="mt-3 text-sm text-danger">
            {proposeMutation.error?.message ?? "Failed to generate proposal"}
          </p>
        ) : null}
      </Card>

      {result ? <ProposalResult eventId={eventId} proposal={result} /> : null}
    </div>
  );
}

function ProposalResult({
  eventId,
  proposal,
}: {
  readonly eventId: string;
  readonly proposal: ProposePlanResult;
}) {
  const hasMissing = proposal.missingFields.length > 0;

  return (
    <>
      {hasMissing ? (
        <Card className="border-danger/30 bg-danger/10 p-5">
          <h3 className="text-sm font-semibold text-danger">
            Missing information
          </h3>
          <ul className="mt-2 list-inside list-disc space-y-1 text-sm text-danger/80">
            {proposal.missingFields.map((field) => (
              <li key={field}>{field}</li>
            ))}
          </ul>
        </Card>
      ) : null}

      <PlanningBriefFormView form={proposal.planningForm} />

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-semibold text-foreground">
              Brief saved to event
            </h2>
            <p className="mt-1 text-sm text-muted-foreground">
              The event now owns this brief. Planning overview and services read from the saved event state.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button asChild size="sm" variant="primary">
              <Link href={`/events/${eventId}/planning`}>
                <Icon name="LayoutDashboard" size={16} />
                Overview
              </Link>
            </Button>
            <Button asChild size="sm" variant="outline">
              <Link href={`/events/${eventId}/planning/services`}>
                <Icon name="CheckCircle2" size={16} />
                Services
              </Link>
            </Button>
          </div>
        </div>
      </Card>
    </>
  );
}
