import { Badge } from "@eventorch/ui/components/badge";
import { Card } from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { formatCurrency } from "../orchestration-dashboard/helpers";
import type { PlanningSnapshotTypeExpectations } from "../../types/planning-snapshot";

interface EventTypeExpectationsProperties {
  readonly expectations?: PlanningSnapshotTypeExpectations;
}

export function EventTypeExpectations({
  expectations,
}: EventTypeExpectationsProperties) {
  if (!expectations) return null;

  return (
    <Card className="min-w-0 bg-default text-default-foreground border-default-foreground/15 p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-sm font-semibold text-default-foreground">
            {expectations.label} expectations
          </p>
          <p className="mt-1 text-sm text-default-foreground/70">
            {expectations.summary}
          </p>
        </div>
        <Badge className="border-default-foreground/30 bg-card px-3 py-1 text-foreground">
          Type guide
        </Badge>
      </div>

      <div className="mt-5 grid min-w-0 gap-3 2xl:grid-cols-2">
        <ExpectationMetric
          label="Services"
          value={String(expectations.requiredServiceCount)}
        />
        <ExpectationMetric
          label="Dependencies"
          value={String(expectations.defaultDependencyCount)}
        />
        <ExpectationMetric
          label="Typical attendance"
          value={
            expectations.defaultAttendeeCount === null
              ? "Not set"
              : String(expectations.defaultAttendeeCount)
          }
        />
        <ExpectationMetric
          label="Typical budget"
          value={
            expectations.defaultPlanningBudget === null
              ? "Not set"
              : formatCurrency(expectations.defaultPlanningBudget)
          }
        />
      </div>

      {expectations.readinessExpectations.length > 0 ? (
        <div className="mt-5 border-t border-default-foreground/15 pt-4">
          <p className="text-xs font-semibold uppercase text-default-foreground/60">
            Planner checks
          </p>
          <div className="mt-3 grid gap-3">
            {expectations.readinessExpectations.map((expectation) => (
              <div className="flex gap-3 text-sm" key={expectation}>
                <Icon
                  className="mt-0.5 shrink-0 text-default-foreground/50"
                  name="CheckCircle2"
                  size={16}
                />
                <span className="text-default-foreground/70">
                  {expectation}
                </span>
              </div>
            ))}
          </div>
        </div>
      ) : null}
    </Card>
  );
}

function ExpectationMetric({
  label,
  value,
}: {
  readonly label: string;
  readonly value: string;
}) {
  return (
    <div className="min-w-0 rounded-md border border-default-foreground/15 bg-default-foreground/10 p-3">
      <p className="text-xs font-semibold uppercase text-default-foreground/60">
        {label}
      </p>
      <p className="mt-1 break-words text-lg font-semibold text-default-foreground">
        {value}
      </p>
    </div>
  );
}
