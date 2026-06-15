"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Badge } from "@eventorch/ui/components/badge";
import { Progress } from "@eventorch/ui/components/progress";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { EventorchData, PlanningReadinessCheck } from "./design-types";

function readinessHref(check: PlanningReadinessCheck, eventId: string): string {
  if (check.route) return check.route;
  switch (check.group) {
    case "PLAN_FOUNDATION":
      return `/events/${eventId}/plan/understanding`;
    case "SERVICE_SCOPE":
    case "ACCOUNTABILITY":
      return `/events/${eventId}/plan/services`;
    case "OPERATIONAL_CONTROL":
      return `/events/${eventId}/plan/dependencies`;
    case "RISK_AND_DECISIONS":
      return `/events/${eventId}/plan/open-items`;
    case "COMMERCIAL_BASELINE":
      return `/events/${eventId}/budget`;
    default:
      return `/events/${eventId}/plan/understanding`;
  }
}

function severityVariant(
  severity: PlanningReadinessCheck["severity"],
): "secondary" | "destructive" {
  return severity === "BLOCKER" ? "destructive" : "secondary";
}

function outcomeLabel(
  outcome: EventorchData["coordinationHandover"]["outcome"],
): string {
  switch (outcome) {
    case "READY_FOR_COORDINATION":
      return "Ready for coordination";
    case "READY_WITH_GAPS":
      return "Ready with gaps";
    default:
      return "Not ready";
  }
}

export function PlanChecklistRail({ data }: { readonly data: EventorchData }) {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId = typeof params.eventId === "string" ? params.eventId : "";
  const handover = data.coordinationHandover;

  return (
    <aside className="sticky top-28 max-h-screen overflow-y-auto border-r border-rule bg-paper px-5 py-7 pb-10">
      <div className="mb-5">
        <p className="m-0 text-xs font-medium uppercase tracking-widest text-ink-4">
          Coordination handover
        </p>
        <div className="mt-3 rounded-lg border border-rule bg-eo-card p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="m-0 text-sm font-semibold text-ink">
                  {outcomeLabel(handover.outcome)}
                </p>
                <Badge variant={handover.canApprove ? "default" : "secondary"}>
                  {handover.canApprove ? "Gate open" : "Gate blocked"}
                </Badge>
              </div>
              <p className="mt-1 mb-0 text-xs text-ink-4">
                {handover.blockerCount} blocker
                {handover.blockerCount === 1 ? "" : "s"} ·{" "}
                {handover.warningCount} warning
                {handover.warningCount === 1 ? "" : "s"}
              </p>
              <p className="mt-1 mb-0 text-xs text-ink-4">
                {handover.coveragePercent}% checklist coverage
              </p>
            </div>
            <span className="font-mono text-base font-medium text-ink">
              {handover.coveragePercent}%
            </span>
          </div>
          <Progress className="mt-3 h-1.5" value={handover.coveragePercent} />
        </div>
      </div>

      <div className="flex flex-col gap-4">
        {handover.groups.map((group) => {
          const blockers = group.checks.filter(
            (check) => !check.complete && check.severity === "BLOCKER",
          ).length;
          const warnings = group.checks.filter(
            (check) => !check.complete && check.severity === "WARNING",
          ).length;
          return (
            <section
              className="rounded-lg border border-rule bg-eo-card p-3"
              key={group.code}
            >
              <div className="flex items-start justify-between gap-3">
                <div>
                  <p className="m-0 text-sm font-semibold text-ink">
                    {group.label}
                  </p>
                  <p className="mt-1 mb-0 text-xs text-ink-4">
                    {group.checks.length} check
                    {group.checks.length === 1 ? "" : "s"}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  {blockers > 0 ? (
                    <Badge variant="destructive">
                      {blockers} blocker{blockers === 1 ? "" : "s"}
                    </Badge>
                  ) : null}
                  {warnings > 0 ? (
                    <Badge variant="secondary">
                      {warnings} warning{warnings === 1 ? "" : "s"}
                    </Badge>
                  ) : null}
                </div>
              </div>

              <div className="mt-3 flex flex-col gap-2">
                {group.checks.map((check) => (
                  <Link
                    className={`group flex items-start gap-3 rounded-md border p-3 no-underline transition-colors ${
                      check.complete
                        ? "border-rule bg-paper hover:border-ok/30"
                        : check.severity === "BLOCKER"
                          ? "border-warn/20 bg-warn-tint/15 hover:border-warn/40 hover:bg-warn-tint/30"
                          : "border-rule bg-paper hover:border-rule/60"
                    }`}
                    href={readinessHref(check, eventId)}
                    key={check.code}
                  >
                    <span
                      className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${
                        check.complete
                          ? "bg-ok-tint text-ok"
                          : check.severity === "BLOCKER"
                            ? "bg-warn-tint text-warn"
                            : "bg-ink/10 text-ink-4"
                      }`}
                    >
                      <Icon
                        name={check.complete ? "Check" : "Clock"}
                        size={12}
                      />
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex flex-wrap items-center gap-2">
                        <span className="block text-sm font-medium leading-snug text-ink">
                          {check.label}
                        </span>
                        <Badge variant={severityVariant(check.severity)}>
                          {check.severity === "BLOCKER" ? "Blocker" : "Warning"}
                        </Badge>
                      </span>
                      <span className="mt-1 block text-xs leading-snug text-ink-4">
                        {check.detail}
                      </span>
                      {check.references.length > 0 ? (
                        <span className="mt-2 flex flex-wrap gap-1.5">
                          {check.references.slice(0, 3).map((reference) => (
                            <span
                              className="inline-flex items-center rounded-full border border-rule bg-paper px-2 py-0.5 text-xs text-ink-4"
                              key={`${check.code}-${reference.type}-${reference.id}`}
                            >
                              {reference.label}
                            </span>
                          ))}
                        </span>
                      ) : null}
                    </span>
                    <Icon
                      name="ChevronRight"
                      size={12}
                      className="mt-1 shrink-0 text-ink-5 transition-colors group-hover:text-accent"
                    />
                  </Link>
                ))}
              </div>
            </section>
          );
        })}
      </div>
    </aside>
  );
}
