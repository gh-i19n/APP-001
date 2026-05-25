"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";

import { EventWorkspaceShell } from "../../components/event-workspace-shell";
import {
  usePlanningDashboardSnapshotByEvent,
  useUpdateServiceTimingMutation,
} from "../../hooks/use-corporate-plan";
import type {
  PlanningDependencyEdge,
  PlanningServiceNode,
  ServiceTiming,
} from "../../types/corporate-planning";
import { ServiceScopeList } from "./service-scope-list";
import { ServiceSignalList } from "./service-signal-list";
import { formatFieldPath, serviceFieldPathLabel } from "../../lib/format-field-path";

const timingOptions: readonly { value: ServiceTiming; label: string }[] = [
  { value: "PRE_EVENT", label: "Pre-Event Setup" },
  { value: "EVENT_DAY", label: "Event Day" },
  { value: "HYBRID", label: "Hybrid" },
  { value: "POST_EVENT", label: "Post-Event Wrap-up" },
];

function serviceStatusVariant(status: PlanningServiceNode["status"]) {
  if (status === "MISSING" || status === "NEEDS_REVIEW") return "danger";
  if (status === "READY_FOR_COORDINATION" || status === "VALIDATED") return "success";
  if (status === "CONFIRMED" || status === "REQUIRED" || status === "SCOPED") {
    return "info";
  }
  return "outline";
}

function readinessVariant(readiness: string | null | undefined) {
  if (readiness === "READY" || readiness === "READY_WITH_MINOR_GAPS") return "success";
  if (readiness === "PARTIALLY_READY") return "warning";
  if (readiness === "BLOCKED" || readiness === "NOT_READY") return "danger";
  return "outline";
}

function formatEnumLabel(value: string): string {
  const lower = value.toLowerCase().replaceAll("_", " ");
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

function relatedDependencies(
  service: PlanningServiceNode,
  dependencies: readonly PlanningDependencyEdge[],
) {
  const serviceRef = service.serviceCode ?? service.id;
  return dependencies.filter(
    (dependency) =>
      (dependency.fromType === "SERVICE" && dependency.fromId === serviceRef) ||
      (dependency.toType === "SERVICE" && dependency.toId === serviceRef) ||
      dependency.fromNode === service.label || dependency.toNode === service.label,
  );
}

function ownsServiceReference(ids: readonly string[], service: PlanningServiceNode) {
  const serviceRef = service.serviceCode ?? service.id;
  return ids.includes(serviceRef) || ids.includes(service.id);
}

export function ServiceDetailView() {
  const params = useParams<{ eventId: string; serviceId: string }>();
  const eventId = params.eventId;
  const serviceId = params.serviceId;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const snapshot = snapshotQuery.data;
  const service = snapshot?.serviceGraph.nodes.find((item) => item.id === serviceId);
  const timingMutation = useUpdateServiceTimingMutation(eventId);

  if (!snapshotQuery.isLoading && snapshot && !service) {
    notFound();
  }

  return (
    <EventWorkspaceShell
      activeStage="PLANNING"
      eventId={eventId}
      planningProgress={snapshot?.readiness.planning}
    >
      {() => {
        if (snapshotQuery.isLoading || !snapshot || !service) {
          return <ServiceDetailLoadingState />;
        }

        const dependencies = relatedDependencies(
          service,
          snapshot.dependencyGraph.edges,
        );
        const ownerRole = service.owner?.ownerRole ?? service.suggestedOwnerRole;
        const provider = service.provider;
        const providerLabel =
          provider?.providerKnown === true
            ? provider.providerName ?? formatEnumLabel(provider.providerType ?? "UNKNOWN")
            : "Provider TBD";
        const planningReadiness = service.readiness?.planning ?? "NOT_READY";
        const linkedRisks = snapshot.riskGraph.nodes.filter((risk) =>
          ownsServiceReference(risk.linkedServiceIds, service) ||
          service.riskIds.includes(risk.riskCode ?? risk.id),
        );
        const linkedMissingFields = snapshot.missingFields.filter((field) =>
          ownsServiceReference(field.linkedServiceIds, service) ||
          service.missingFieldIds.includes(field.id),
        );

        return (
          <div className="mx-auto max-w-4xl space-y-5">
            <nav className="flex items-center gap-2 text-sm text-muted-foreground">
              <Link
                className="hover:text-foreground"
                href={`/events/${eventId}/planning`}
              >
                Planning
              </Link>
              <Icon name="ChevronRight" size={14} />
              <Link
                className="hover:text-foreground"
                href={`/events/${eventId}/planning/services`}
              >
                Services
              </Link>
              <Icon name="ChevronRight" size={14} />
              <span className="text-foreground">{service.label}</span>
            </nav>

            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-semibold uppercase text-muted-foreground">
                  {service.category}
                </p>
                <h1 className="mt-1 text-2xl font-semibold text-foreground">
                  {service.label}
                </h1>
                <div className="mt-2 flex flex-wrap items-center gap-2">
                  <Badge
                    className="normal-case"
                    variant={serviceStatusVariant(service.status)}
                  >
                    {formatEnumLabel(service.status)}
                  </Badge>
                  <Badge className="normal-case" variant="outline">
                    Phase: {formatEnumLabel(service.requiredPhase)}
                  </Badge>
                  <Badge className="normal-case" variant="outline">
                    Timing: {formatEnumLabel(service.timing)}
                  </Badge>
                  <Badge
                    className="normal-case"
                    variant={readinessVariant(planningReadiness)}
                  >
                    Planning: {formatEnumLabel(planningReadiness)}
                  </Badge>
                  {provider?.contractStatus ? (
                    <Badge className="normal-case" variant="outline">
                      Contract: {formatEnumLabel(provider.contractStatus)}
                    </Badge>
                  ) : null}
                </div>
              </div>
              <Button asChild size="sm" variant="outline">
                <Link href={`/events/${eventId}/planning/graph`}>
                  <Icon name="Diagram" size={14} />
                  View in graph
                </Link>
              </Button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card className="rounded-lg border py-0 shadow-sm">
                <CardContent className="p-4">
                  <p className="text-xs font-semibold uppercase text-muted-foreground">
                    Owner
                  </p>
                  <p className="mt-1 text-sm text-foreground">
                    {ownerRole ?? "Not specified"}
                  </p>
                </CardContent>
              </Card>
              <Card className="rounded-lg border py-0 shadow-sm">
                <CardContent className="p-4">
                  <p className="text-xs font-semibold uppercase text-muted-foreground">
                    Timing
                  </p>
                  <div className="mt-1">
                    <Select
                      disabled={timingMutation.isPending}
                      onValueChange={(value) =>
                        timingMutation.mutate({
                          serviceRequirementId: service.id,
                          timing: value as ServiceTiming,
                        })
                      }
                      value={service.timing}
                    >
                      <SelectTrigger className="h-8 w-full text-sm">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent>
                        {timingOptions.map((option) => (
                          <SelectItem key={option.value} value={option.value}>
                            {option.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  </div>
                </CardContent>
              </Card>
              <Card className="rounded-lg border py-0 shadow-sm">
                <CardContent className="p-4">
                  <p className="text-xs font-semibold uppercase text-muted-foreground">
                    Provider
                  </p>
                  <p className="mt-1 text-sm text-foreground">
                    {providerLabel}
                  </p>
                </CardContent>
              </Card>
              <Card className="rounded-lg border py-0 shadow-sm">
                <CardContent className="p-4">
                  <p className="text-xs font-semibold uppercase text-muted-foreground">
                    Dependencies
                  </p>
                  <p className="mt-1 text-sm text-foreground">
                    {dependencies.length}
                  </p>
                </CardContent>
              </Card>
            </div>

            <Card className="rounded-lg border py-0 shadow-sm">
              <CardContent className="p-4">
                <h2 className="text-sm font-semibold text-foreground">
                  Scope
                </h2>
                <p className="mt-2 text-sm text-muted-foreground">
                  {service.description ?? "No description supplied by the plan engine."}
                </p>
                {service.scope ? (
                  <div className="mt-4 grid gap-3 md:grid-cols-2">
                    <ServiceScopeList title="Known" values={service.scope.known} />
                    <ServiceScopeList title="Unknown" values={service.scope.unknown} />
                    <ServiceScopeList title="Excluded" values={service.scope.excluded} />
                    <ServiceScopeList
                      title="Open questions"
                      values={service.scope.openQuestions}
                    />
                  </div>
                ) : null}
                {service.riskIfMissing ? (
                  <p className="mt-3 rounded-lg border border-danger/30 bg-danger-50 px-3 py-2 text-sm text-danger">
                    {service.riskIfMissing}
                  </p>
                ) : null}
              </CardContent>
            </Card>

            <div className="grid gap-4 lg:grid-cols-2">
              <Card className="rounded-lg border py-0 shadow-sm">
                <CardContent className="p-4">
                  <h2 className="text-sm font-semibold text-foreground">
                    Requirements
                  </h2>
                  <div className="mt-3 grid gap-2">
                    {service.requirements.length > 0 ? (
                      service.requirements.map((requirement) => (
                        <div
                          className="rounded-lg border border-border px-3 py-2"
                          key={requirement.id ?? requirement.description}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            {requirement.type ? (
                              <Badge variant="outline">
                                {formatEnumLabel(requirement.type)}
                              </Badge>
                            ) : null}
                            {requirement.priority ? (
                              <Badge variant="outline">{requirement.priority}</Badge>
                            ) : null}
                            {requirement.needsHumanReview ? (
                              <Badge variant="warning">Review</Badge>
                            ) : null}
                          </div>
                          {requirement.description ? (
                            <p className="mt-2 text-sm text-muted-foreground">
                              {requirement.description}
                            </p>
                          ) : null}
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        No planning requirements recorded.
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>

              <Card className="rounded-lg border py-0 shadow-sm">
                <CardContent className="p-4">
                  <h2 className="text-sm font-semibold text-foreground">
                    Deliverables
                  </h2>
                  <div className="mt-3 grid gap-2">
                    {service.deliverables.length > 0 ? (
                      service.deliverables.map((deliverable) => (
                        <div
                          className="rounded-lg border border-border px-3 py-2"
                          key={deliverable.id ?? deliverable.name}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="min-w-0 flex-1 text-sm font-medium text-foreground">
                              {deliverable.name ?? "Untitled deliverable"}
                            </p>
                            {deliverable.status ? (
                              <Badge variant="outline">
                                {formatEnumLabel(deliverable.status)}
                              </Badge>
                            ) : null}
                          </div>
                          {deliverable.description ? (
                            <p className="mt-2 text-sm text-muted-foreground">
                              {deliverable.description}
                            </p>
                          ) : null}
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground">
                        No planning deliverables recorded.
                      </p>
                    )}
                  </div>
                </CardContent>
              </Card>
            </div>

            <Card className="rounded-lg border py-0 shadow-sm">
              <CardContent className="p-4">
                <h2 className="text-sm font-semibold text-foreground">
                  Linked planning signals
                </h2>
                <div className="mt-3 grid gap-3 md:grid-cols-3">
                  <ServiceSignalList
                    emptyLabel="No linked risks"
                    items={linkedRisks.map((risk) => risk.risk)}
                    title="Risks"
                  />
                  <ServiceSignalList
                    emptyLabel="No linked missing fields"
                    items={linkedMissingFields.map(
                      (field) => field.question ?? formatFieldPath(field.fieldPath),
                    )}
                    title="Missing fields"
                  />
                  <ServiceSignalList
                    emptyLabel="No budget or programme links"
                    items={[
                      ...service.budgetLineIds.map((id) => `Budget: ${id}`),
                      ...service.programmeItemIds.map((id) => `Programme: ${id}`),
                    ]}
                    title="Plan links"
                  />
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-lg border py-0 shadow-sm">
              <CardContent className="p-4">
                <div className="mb-3 flex items-center justify-between">
                  <h2 className="text-sm font-semibold text-foreground">
                    Dependencies
                  </h2>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/events/${eventId}/planning/graph`}>
                      Open graph
                    </Link>
                  </Button>
                </div>
                {dependencies.length > 0 ? (
                  <div className="grid gap-2">
                    {dependencies.map((dependency) => {
                      const serviceRef = service.serviceCode ?? service.id;
                      const isSource =
                        (dependency.fromType === "SERVICE" &&
                          dependency.fromId === serviceRef) ||
                        dependency.fromNode === service.label;
                      return (
                        <div
                          className="rounded-lg border border-border px-3 py-2 text-sm"
                          key={dependency.id}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline">
                              {dependency.dependencyType}
                            </Badge>
                            <Badge
                              variant={
                                dependency.criticality === "CRITICAL"
                                  ? "danger"
                                  : "outline"
                              }
                            >
                              {dependency.criticality}
                            </Badge>
                            <span className="text-muted-foreground">
                              {isSource
                                ? `${service.label} enables ${dependency.toNode}`
                                : `${service.label} waits for ${dependency.fromNode}`}
                            </span>
                          </div>
                          {dependency.reason ? (
                            <p className="mt-2 text-xs text-muted-foreground">
                              {dependency.reason}
                            </p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">
                    No dependencies wired to this service.
                  </p>
                )}
              </CardContent>
            </Card>
          </div>
        );
      }}
    </EventWorkspaceShell>
  );
}

function ServiceDetailLoadingState() {
  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <Skeleton className="h-5 w-64" />
      <Skeleton className="h-20 w-full rounded-lg" />
      <div className="grid gap-4 sm:grid-cols-3">
        <Skeleton className="h-24 rounded-lg" />
        <Skeleton className="h-24 rounded-lg" />
        <Skeleton className="h-24 rounded-lg" />
      </div>
      <Skeleton className="h-40 rounded-lg" />
    </div>
  );
}
