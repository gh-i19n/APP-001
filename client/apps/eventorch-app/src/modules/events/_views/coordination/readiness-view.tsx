"use client";

import { Icon } from "@eventorch/ui/lib/icons/icon";
import { StageGateView } from "../lifecycle/stage-gate-view";

export function CoordinationReadinessView() {
  return (
    <StageGateView
      description="Resolve the remaining planning requirements, then approve the delivery baseline and move the event into Control."
      gatePanel={
        <ol
          aria-label="Coordination review sequence"
          className="m-0 grid list-none gap-3 p-0 md:grid-cols-3"
        >
          <li className="rounded-lg border border-border bg-surface p-4">
            <Icon className="text-primary" name="Briefcase" size={16} />
            <p className="m-0 mt-3 text-sm font-semibold">1. Package Leads prepare</p>
            <p className="m-0 mt-1 text-xs text-foreground-muted">
              Scope, people, dates, outputs, suppliers and funding are complete.
            </p>
          </li>
          <li className="rounded-lg border border-border bg-surface p-4">
            <Icon className="text-primary" name="TaskSquare" size={16} />
            <p className="m-0 mt-3 text-sm font-semibold">2. Delivery Lead reviews</p>
            <p className="m-0 mt-1 text-xs text-foreground-muted">
              Package plans, shared dates and dependencies work together.
            </p>
          </li>
          <li className="rounded-lg border border-border bg-surface p-4">
            <Icon className="text-primary" name="TickCircle" size={16} />
            <p className="m-0 mt-3 text-sm font-semibold">3. Lead Planner approves</p>
            <p className="m-0 mt-1 text-xs text-foreground-muted">
              One approved baseline is created and Control begins.
            </p>
          </li>
        </ol>
      }
      stage="coordination"
      title="Readiness"
    />
  );
}
