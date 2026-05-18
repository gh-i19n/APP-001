"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { EventWorkspaceShell } from "../../components/event-workspace-shell";
import { useRisks } from "../../hooks/use-planning-data";
import { useServicesByEvent } from "../../hooks/use-planning-services";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { RiskSeverity } from "../../types/orchestration";

const severityVariant: Record<RiskSeverity, "danger" | "warning" | "info"> = {
  critical: "danger",
  high: "danger",
  medium: "warning",
  low: "info",
};

const categoryLabels: Record<string, string> = {
  unassigned: "Unassigned services",
  dependency_gap: "Dependency gaps",
  budget_gap: "Budget gaps",
  blocked_service: "Blocked services",
  missing_provider: "Missing providers",
};

export function RisksView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const { data: risks, isLoading, isError } = useRisks(eventId);
  const { data: services } = useServicesByEvent(eventId);

  const riskList = risks ?? [];
  const criticalHighCount = riskList.filter(
    (r) => r.severity === "critical" || r.severity === "high",
  ).length;

  const resolvedName = (serviceId: string) =>
    (services ?? []).find((s) => s.id === serviceId)?.name ?? serviceId;

  const groupedRisks = riskList.reduce(
    (acc, risk) => {
      if (!acc[risk.category]) acc[risk.category] = [];
      acc[risk.category].push(risk);
      return acc;
    },
    {} as Record<string, typeof riskList>,
  );

  return (
    <EventWorkspaceShell activeStage="PLANNING" eventId={eventId}>
      {() => (
        <div className="space-y-5 max-w-7xl mx-auto">
          <div>
            <h1 className="text-2xl font-semibold text-foreground">
              Risk Assessment
            </h1>
            <p className="mt-1 text-sm text-muted-foreground">
              {riskList.length} risks identified · {criticalHighCount}{" "}
              critical/high
            </p>
          </div>

          {isLoading && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              Analysing risks…
            </p>
          )}

          {isError && (
            <p className="py-8 text-center text-sm text-danger">
              Failed to load risks.
            </p>
          )}

          {!isLoading && !isError && riskList.length === 0 && (
            <p className="py-8 text-center text-sm text-muted-foreground">
              No risks identified.
            </p>
          )}

          {!isLoading &&
            !isError &&
            Object.entries(groupedRisks).map(([category, items]) => (
              <div key={category}>
                <h2 className="mb-3 text-sm font-semibold uppercase tracking-wide text-muted-foreground">
                  {categoryLabels[category] ?? category}
                </h2>
                <div className="grid gap-3">
                  {items.map((risk) => (
                    <Card
                      key={risk.id}
                      className="rounded-lg border py-0 shadow-sm"
                    >
                      <CardContent className="p-4">
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0 flex-1">
                            <p className="text-sm">{risk.description}</p>
                            {risk.relatedServiceIds.length > 0 && (
                              <div className="mt-2 flex flex-wrap gap-1">
                                {risk.relatedServiceIds.map((id) => (
                                  <Link
                                    key={id}
                                    href={`/events/${eventId}/planning/services/${id}`}
                                  >
                                    <Badge
                                      variant="outline"
                                      className="text-xs"
                                    >
                                      {resolvedName(id)}
                                    </Badge>
                                  </Link>
                                ))}
                              </div>
                            )}
                          </div>
                          <Badge
                            variant={
                              severityVariant[risk.severity as RiskSeverity] ??
                              "outline"
                            }
                          >
                            {risk.severity}
                          </Badge>
                        </div>
                        <div className="mt-3 flex items-center gap-2 text-xs text-muted-foreground">
                          <Icon name="Info" size={14} />
                          <span>{risk.suggestedAction}</span>
                        </div>
                      </CardContent>
                    </Card>
                  ))}
                </div>
              </div>
            ))}
        </div>
      )}
    </EventWorkspaceShell>
  );
}
