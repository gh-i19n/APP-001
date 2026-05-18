"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Card } from "@eventorch/ui/components/card";
import type { PlanGenerationApiResult } from "../../services/plan-engine.service";

interface PlanEngineSummaryProperties {
  readonly result: PlanGenerationApiResult;
}

export function PlanEngineSummary({ result }: PlanEngineSummaryProperties) {
  const totalServices = result.createdServices + result.skippedServices;
  const totalDependencies = result.createdDependencies + result.skippedDependencies;

  return (
    <Card className="border border-border bg-card p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">
            Generated plan summary
          </h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {totalServices} services and {totalDependencies} dependencies reviewed.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Badge variant="success">{result.createdServices} services created</Badge>
          <Badge variant="info">{result.skippedServices} existing</Badge>
        </div>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2">
        <div className="rounded-md border border-border bg-muted/30 p-3">
          <p className="text-xs font-medium uppercase text-muted-foreground">
            Dependencies
          </p>
          <p className="mt-1 text-2xl font-semibold text-foreground">
            {result.createdDependencies}
          </p>
          <p className="text-sm text-muted-foreground">
            {result.skippedDependencies} already wired
          </p>
        </div>
        <div className="rounded-md border border-border bg-muted/30 p-3">
          <p className="text-xs font-medium uppercase text-muted-foreground">
            Services
          </p>
          <p className="mt-1 text-2xl font-semibold text-foreground">
            {result.createdServices}
          </p>
          <p className="text-sm text-muted-foreground">
            {result.services.length} matched templates
          </p>
        </div>
      </div>
    </Card>
  );
}
