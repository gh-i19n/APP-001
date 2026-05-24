"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card } from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams } from "next/navigation";
import { useState } from "react";
import { useProposePlanMutation } from "../../hooks/use-plan-engine";
import type { ProposePlanResult } from "../../services/plan-engine.service";
import { formatCurrency } from "../orchestration-dashboard/helpers";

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

      {result ? <ProposalResult proposal={result} /> : null}
    </div>
  );
}

function ProposalResult({ proposal }: { readonly proposal: ProposePlanResult }) {
  const brief = proposal.briefData;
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

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-foreground">
          Extracted brief
        </h2>
        <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {brief.eventName ? (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Event name</p>
              <p className="mt-0.5 text-sm text-foreground">{brief.eventName}</p>
            </div>
          ) : null}
          {brief.eventType ? (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Type</p>
              <p className="mt-0.5 text-sm text-foreground">{brief.eventType}</p>
            </div>
          ) : null}
          {brief.startDate ? (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Start date</p>
              <p className="mt-0.5 text-sm text-foreground">{brief.startDate}</p>
            </div>
          ) : null}
          {brief.endDate ? (
            <div>
              <p className="text-xs font-medium text-muted-foreground">End date</p>
              <p className="mt-0.5 text-sm text-foreground">{brief.endDate}</p>
            </div>
          ) : null}
          {brief.venueName ? (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Venue</p>
              <p className="mt-0.5 text-sm text-foreground">{brief.venueName}</p>
            </div>
          ) : null}
          {brief.attendeeCount != null ? (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Attendees</p>
              <p className="mt-0.5 text-sm text-foreground">{brief.attendeeCount}</p>
            </div>
          ) : null}
          {brief.planningBudget != null ? (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Budget</p>
              <p className="mt-0.5 text-sm text-foreground">{formatCurrency(brief.planningBudget)}</p>
            </div>
          ) : null}
          {brief.timezone ? (
            <div>
              <p className="text-xs font-medium text-muted-foreground">Timezone</p>
              <p className="mt-0.5 text-sm text-foreground">{brief.timezone}</p>
            </div>
          ) : null}
        </div>
        {brief.description ? (
          <p className="mt-4 text-sm text-muted-foreground">{brief.description}</p>
        ) : null}
      </Card>

      <Card className="p-5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-foreground">
            Proposed services
          </h2>
          <Badge variant="info">{proposal.services.length}</Badge>
        </div>
        {proposal.services.length === 0 ? (
          <p className="mt-4 text-sm text-muted-foreground">
            No services proposed.
          </p>
        ) : (
          <div className="mt-4 grid gap-3">
            {proposal.services.map((service) => (
              <div
                className="rounded-md border border-border bg-muted/20 p-4"
                key={service.name}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm font-medium text-foreground">
                      {service.name}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {service.timing}
                      {service.budgetEstimate != null
                        ? ` · ${formatCurrency(service.budgetEstimate)}`
                        : null}
                    </p>
                  </div>
                </div>
                {service.sourceInBrief ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Source: {service.sourceInBrief}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        )}
      </Card>

      {proposal.dependencies.length > 0 ? (
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">
              Dependencies
            </h2>
            <Badge variant="info">{proposal.dependencies.length}</Badge>
          </div>
          <div className="mt-4 grid gap-3">
            {proposal.dependencies.map((dep, i) => (
              <div
                className="rounded-md border border-border bg-muted/20 p-4"
                key={i}
              >
                <p className="text-sm text-foreground">
                  {dep.upstreamServiceName} → {dep.downstreamServiceName}
                </p>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  {dep.dependencyType}{dep.reason ? ` · ${dep.reason}` : null}
                </p>
              </div>
            ))}
          </div>
        </Card>
      ) : null}

      {proposal.risks.length > 0 ? (
        <Card className="p-5">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold text-foreground">
              Risks
            </h2>
            <Badge variant="warning">{proposal.risks.length}</Badge>
          </div>
          <div className="mt-4 grid gap-3">
            {proposal.risks.map((risk, i) => (
              <div
                className="rounded-md border border-border bg-muted/20 p-4"
                key={i}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-sm text-foreground">
                      {risk.description}
                    </p>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      {risk.category} · {risk.severity}
                    </p>
                  </div>
                  <Badge
                    variant={
                      risk.severity === "CRITICAL" || risk.severity === "HIGH"
                        ? "danger"
                        : "warning"
                    }
                  >
                    {risk.severity}
                  </Badge>
                </div>
                {risk.mitigation ? (
                  <p className="mt-2 text-xs text-muted-foreground">
                    Mitigation: {risk.mitigation}
                  </p>
                ) : null}
              </div>
            ))}
          </div>
        </Card>
      ) : null}
    </>
  );
}
