"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { EventWorkspaceShell } from "../../components/event-workspace-shell";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams } from "next/navigation";
import Link from "next/link";
import { Card } from "@eventorch/ui/components/card";
import { PlanEngineGenerator } from "./plan-engine-generator";
import {
  createPlanningChecklistItems,
  getPrimaryPlanningAction,
  PlanningSetupChecklist,
  type PlanningChecklistItem,
} from "./planning-setup-checklist";
import { useDependenciesByEvent } from "../../hooks/use-planning-dependencies";
import {
  useBudget,
  useReviewItems,
  useRisks,
} from "../../hooks/use-planning-data";
import { useServicesByEvent } from "../../hooks/use-planning-services";

function NextActions({
  items,
}: {
  readonly items: readonly PlanningChecklistItem[];
}) {
  const primaryAction = getPrimaryPlanningAction(items);
  const supportingActions = items
    .filter((item) => item.id !== primaryAction?.id)
    .filter((item) => item.status === "attention" || item.status === "pending")
    .slice(0, 3);

  return (
    <Card className="h-fit p-8">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h3 className="text-sm font-semibold text-foreground">Next action</h3>
          <p className="mt-1 text-sm text-muted-foreground">
            {primaryAction
              ? primaryAction.detail
              : "The planning setup is ready for blueprint lock."}
          </p>
        </div>
        <Badge
          className="px-3 py-1"
          variant={primaryAction?.status === "attention" ? "danger" : "success"}
        >
          {primaryAction ? "Open" : "Ready"}
        </Badge>
      </div>

      {primaryAction ? (
        <Button asChild className="mt-4 w-full">
          <Link href={primaryAction.href}>
            {primaryAction.label}
            <Icon name="ChevronRight" size={16} />
          </Link>
        </Button>
      ) : null}

      {supportingActions.length > 0 ? (
        <div className="mt-4 border-t border-border pt-4">
          <p className="mb-2 text-xs font-semibold uppercase text-muted-foreground">
            Also needs work
          </p>
          <div className="grid gap-2">
            {supportingActions.map((action) => (
              <Link
                className="flex items-center justify-between gap-3 rounded-md border border-border px-3 py-2 text-sm transition-colors hover:bg-muted/50"
                href={action.href}
                key={action.id}
              >
                <span className="text-foreground">{action.label}</span>
                <Badge
                  className="px-3 py-1"
                  variant={action.status === "attention" ? "danger" : "outline"}
                >
                  {action.status === "attention" ? "Attention" : "Pending"}
                </Badge>
              </Link>
            ))}
          </div>
        </div>
      ) : null}
    </Card>
  );
}

export function PlanningOverviewView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const servicesQuery = useServicesByEvent(eventId);
  const dependenciesQuery = useDependenciesByEvent(eventId);
  const budgetQuery = useBudget(eventId);
  const risksQuery = useRisks(eventId);
  const reviewQuery = useReviewItems(eventId);

  return (
    <EventWorkspaceShell activeStage="PLANNING" eventId={eventId}>
      {({ blueprint }) => {
        const fallbackFields = new Set(blueprint.fallbackFields);
        const showVenue = !fallbackFields.has("venue");
        const showAttendance = !fallbackFields.has("expectedAttendance");
        const basePath = `/events/${eventId}/planning`;
        const checklistItems = createPlanningChecklistItems({
          blueprint,
          basePath,
          services: servicesQuery.data,
          dependencies: dependenciesQuery.data,
          budget: budgetQuery.data,
          risks: risksQuery.data,
          reviewItems: reviewQuery.data,
          isLoading: {
            services: servicesQuery.isLoading,
            dependencies: dependenciesQuery.isLoading,
            budget: budgetQuery.isLoading,
            risks: risksQuery.isLoading,
            review: reviewQuery.isLoading,
          },
          isError: {
            services: servicesQuery.isError,
            dependencies: dependenciesQuery.isError,
            budget: budgetQuery.isError,
            risks: risksQuery.isError,
            review: reviewQuery.isError,
          },
        });

        return (
          <div className="space-y-5 max-w-7xl mx-auto">
            <PlanEngineGenerator blueprint={blueprint} eventId={eventId} />
            <div>
              <h1 className="text-2xl font-semibold text-foreground">
                {blueprint.name} · Planning overview
              </h1>
              <p className="mt-1 text-sm text-muted-foreground">
                {showVenue ? (
                  <span className="mr-3">{blueprint.venue}</span>
                ) : null}
                {showAttendance ? (
                  <span>{blueprint.expectedAttendance} attendees</span>
                ) : null}
              </p>
            </div>

            <div className="grid gap-5 xl:grid-cols-2">
              <PlanningSetupChecklist items={checklistItems} />
              <NextActions items={checklistItems} />
            </div>
          </div>
        );
      }}
    </EventWorkspaceShell>
  );
}
