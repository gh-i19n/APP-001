"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Card } from "@eventorch/ui/components/card";
import type { PlanningBriefForm } from "../../types/planning-brief-form";
import { formatCurrency } from "../orchestration-dashboard/helpers";

interface PlanningBriefOverviewProperties {
  readonly form: PlanningBriefForm;
}

export function PlanningBriefOverview({ form }: PlanningBriefOverviewProperties) {
  const sections = form.sections.filter((section) => section.fields.length > 0);
  const summary = sections.find((section) => section.key === "planning_summary");
  const sourceSections = sections.filter((section) => section.key !== "planning_summary");
  const summaryFields = summary?.fields.slice(0, 6) ?? [];

  return (
    <Card className="p-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-sm font-semibold text-foreground">
            Brief-shaped plan
          </h2>
          <p className="mt-1 text-sm text-muted-foreground">
            Overview generated from the submitted planning brief.
          </p>
        </div>
        <Badge variant="info">
          {sourceSections.length} brief section{sourceSections.length === 1 ? "" : "s"}
        </Badge>
      </div>

      {summaryFields.length > 0 ? (
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          {summaryFields.map((field) => (
            <div className="rounded-md border border-border bg-muted/20 p-3" key={field.key}>
              <p className="text-xs font-medium text-muted-foreground">
                {field.label}
              </p>
              <p className="mt-1 truncate text-sm font-medium text-foreground">
                {displayValue(field.fieldType, field.value)}
              </p>
            </div>
          ))}
        </div>
      ) : null}

      {sourceSections.length > 0 ? (
        <div className="mt-4 grid gap-3 lg:grid-cols-3">
          {sourceSections.slice(0, 6).map((section) => (
            <div className="rounded-md border border-border bg-card p-3" key={section.key}>
              <div className="flex items-center justify-between gap-2">
                <p className="truncate text-sm font-medium text-foreground">
                  {section.title}
                </p>
                <Badge variant="secondary">{section.fields.length}</Badge>
              </div>
              <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
                {section.fields[0]?.label}: {section.fields[0]?.value}
              </p>
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-4 text-sm text-muted-foreground">
          Paste a professional brief in Brief Intake to shape this overview.
        </p>
      )}
    </Card>
  );
}

function displayValue(fieldType: string, value: string) {
  if (fieldType !== "MONEY") {
    return value;
  }
  const numericValue = Number(value);
  return Number.isFinite(numericValue) && value.trim() !== ""
    ? formatCurrency(numericValue)
    : value;
}
