"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { InlineEdit } from "@eventorch/ui/components/inline-edit";
import { cn } from "@eventorch/ui/lib/utils";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Separator } from "@eventorch/ui/components/separator";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { notFound, useParams } from "next/navigation";

import { EventWorkspaceShell } from "../../components/event-workspace-shell";
import {
  usePlanningDashboardSnapshotByEvent,
  useUpdateServiceRequirementMutation,
  useUpdateServiceTimingMutation,
} from "../../hooks/use-corporate-plan";
import type {
  PlanningDependencyEdge,
  PlanningServiceNode,
  ServiceTiming,
} from "../../types/corporate-planning";
import { formatFieldPath } from "../../lib/format-field-path";

const statusOptions: readonly { value: string; label: string }[] = [
  { value: "IDENTIFIED", label: "Identified" },
  { value: "REQUIRED", label: "Required" },
  { value: "OPTIONAL", label: "Optional" },
  { value: "NOT_APPLICABLE", label: "N/A" },
  { value: "SCOPED", label: "Scoped" },
  { value: "VALIDATED", label: "Validated" },
  { value: "READY_FOR_COORDINATION", label: "Ready for coordination" },
  { value: "MISSING", label: "Missing" },
  { value: "NEEDS_REVIEW", label: "Needs review" },
];

const timingOptions: readonly { value: ServiceTiming; label: string }[] = [
  { value: "PRE_EVENT", label: "Pre-Event Setup" },
  { value: "EVENT_DAY", label: "Event Day" },
  { value: "HYBRID", label: "Hybrid" },
  { value: "POST_EVENT", label: "Post-Event Wrap-up" },
];

function formatLabel(value: string): string {
  return value
    .toLowerCase()
    .replaceAll("_", " ")
    .replace(/\b\w/g, (c) => c.toUpperCase());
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
  const updateMutation = useUpdateServiceRequirementMutation(eventId);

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

        const dependencies = relatedDependencies(service, snapshot.dependencyGraph.edges);
        const ownerRole = service.owner?.ownerRole ?? service.suggestedOwnerRole;
        const provider = service.provider;
        const providerLabel =
          provider?.providerKnown === true
            ? provider.providerName ?? formatLabel(provider.providerType ?? "UNKNOWN")
            : null;
        const planningReadiness = service.readiness?.planning ?? "NOT_READY";
        const linkedRisks = snapshot.riskGraph.nodes.filter(
          (risk) =>
            ownsServiceReference(risk.linkedServiceIds, service) ||
            service.riskIds.includes(risk.riskCode ?? risk.id),
        );
        const linkedMissingFields = snapshot.missingFields.filter(
          (field) =>
            ownsServiceReference(field.linkedServiceIds, service) ||
            service.missingFieldIds.includes(field.id),
        );

        return (
          <div className="space-y-6 px-6 py-8">
            {/* ---- Breadcrumb ---- */}
            <nav className="flex items-center gap-2 text-xs text-muted-foreground">
              <Link className="transition-colors hover:text-foreground" href={`/events/${eventId}/planning`}>
                Planning
              </Link>
              <Icon name="ChevronRight" size={12} />
              <Link className="transition-colors hover:text-foreground" href={`/events/${eventId}/planning/services`}>
                Services
              </Link>
              <Icon name="ChevronRight" size={12} />
              <span className="font-medium text-foreground">{service.label}</span>
            </nav>

            {/* ---- Header ---- */}
            <div className="space-y-3">
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="info">{service.category}</Badge>
                <InlineEdit
                  onSave={async (next) =>
                    updateMutation.mutateAsync({
                      serviceRequirementId: service.id,
                      fields: { status: next },
                    })
                  }
                  options={statusOptions}
                  type="select"
                  value={service.status}
                />
                <Badge variant="outline">
                  {formatLabel(service.requiredPhase)}
                </Badge>
              </div>
              <div className="flex flex-col gap-4 md:flex-row md:items-start md:justify-between">
                <div className="min-w-0 space-y-2">
                  <h1 className="text-2xl font-semibold tracking-tight text-foreground">
                    <InlineEdit
                      onSave={async (next) =>
                        updateMutation.mutateAsync({
                          serviceRequirementId: service.id,
                          fields: { serviceName: next },
                        })
                      }
                      value={service.label}
                    />
                  </h1>
                  <div className="flex flex-wrap items-center gap-2 text-sm text-muted-foreground">
                    <span className="flex items-center gap-1">
                      <Icon name="Clock" size={13} />
                      {formatLabel(service.timing)}
                    </span>
                    <span className="text-muted-foreground/40">·</span>
                    <span className={`flex items-center gap-1 ${
                      planningReadiness === "READY" || planningReadiness === "READY_WITH_MINOR_GAPS"
                        ? "text-success"
                        : planningReadiness === "PARTIALLY_READY"
                          ? "text-warning"
                          : "text-danger"
                    }`}>
                      <Icon name="CheckCircle2" size={13} />
                      {formatLabel(planningReadiness)}
                    </span>
                    {provider?.contractStatus ? (
                      <>
                        <span className="text-muted-foreground/40">·</span>
                        <span className="flex items-center gap-1">
                          <Icon name="DocumentText" size={13} />
                          {formatLabel(provider.contractStatus)}
                        </span>
                      </>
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
            </div>

            <Separator />

            {/* ---- Meta grid ---- */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Card>
                <CardContent className="space-y-2 py-5">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <Icon className="mr-1 inline" name="Profile" size={12} />
                    Owner
                  </p>
                  <InlineEdit
                    onSave={async (next) =>
                      updateMutation.mutateAsync({
                        serviceRequirementId: service.id,
                        fields: {
                          owner: {
                            ownerRole: next,
                            stakeholderId: service.owner?.stakeholderId ?? null,
                            ownerName: service.owner?.ownerName ?? null,
                            responsibleTeam: service.owner?.responsibleTeam ?? null,
                          },
                        },
                      })
                    }
                    placeholder="Set owner role"
                    value={ownerRole ?? ""}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-2 py-5">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <Icon className="mr-1 inline" name="Clock" size={12} />
                    Timing
                  </p>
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
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-2 py-5">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <Icon className="mr-1 inline" name="People" size={12} />
                    Provider
                  </p>
                  <InlineEdit
                    onSave={async (next) =>
                      updateMutation.mutateAsync({
                        serviceRequirementId: service.id,
                        fields: {
                          provider: {
                            providerKnown: !!next,
                            providerName: next,
                            providerType: service.provider?.providerType ?? "UNKNOWN",
                            contractStatus: service.provider?.contractStatus ?? "UNKNOWN",
                            contactName: service.provider?.contactName ?? null,
                            contactEmail: service.provider?.contactEmail ?? null,
                            needsHumanReview: false,
                          },
                        },
                      })
                    }
                    placeholder="Set provider"
                    value={providerLabel ?? ""}
                  />
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-2 py-5">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <Icon className="mr-1 inline" name="Diagram" size={12} />
                    Dependencies
                  </p>
                  <p className="text-sm font-medium text-foreground">
                    {dependencies.length} edge{dependencies.length !== 1 ? "s" : ""}
                  </p>
                </CardContent>
              </Card>
            </div>

            {/* ---- Description ---- */}
            <Card>
              <CardContent className="space-y-5 py-5">
                <div className="space-y-1">
                  <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                    <Icon className="mr-1 inline" name="InfoCircle" size={12} />
                    Description
                  </p>
                  <InlineEdit
                    onSave={async (next) =>
                      updateMutation.mutateAsync({
                        serviceRequirementId: service.id,
                        fields: { description: next },
                      })
                    }
                    placeholder="No description provided — click to add one"
                    type="textarea"
                    value={service.description ?? ""}
                  />
                </div>

                {service.scope ? (
                  <>
                    <Separator />
                    <div className="grid gap-5 sm:grid-cols-2">
                      <ScopeColumn
                        field="known"
                        items={service.scope.known}
                        service={service}
                        title="Known"
                        tone="success"
                        updateMutation={updateMutation}
                      />
                      <ScopeColumn
                        field="unknown"
                        items={service.scope.unknown}
                        service={service}
                        title="Unknown"
                        tone="warning"
                        updateMutation={updateMutation}
                      />
                      <ScopeColumn
                        field="excluded"
                        items={service.scope.excluded}
                        service={service}
                        title="Excluded"
                        tone="muted"
                        updateMutation={updateMutation}
                      />
                      <ScopeColumn
                        field="openQuestions"
                        items={service.scope.openQuestions}
                        service={service}
                        title="Open questions"
                        tone="info"
                        updateMutation={updateMutation}
                      />
                    </div>
                  </>
                ) : null}

                {service.riskIfMissing ? (
                  <div className="rounded-lg border border-danger/20 bg-danger-50/50 px-3 py-2">
                    <div className="flex items-start gap-2">
                      <Icon className="mt-0.5 shrink-0 text-danger" name="AlertTriangle" size={12} />
                      <p className="text-xs text-danger">{service.riskIfMissing}</p>
                    </div>
                  </div>
                ) : null}
              </CardContent>
            </Card>

            {/* ---- Requirements & Deliverables ---- */}
            <div className="grid gap-6 lg:grid-cols-2">
              <Card>
                <CardContent className="space-y-4 py-5">
                  <div className="flex items-center gap-2">
                    <Icon name="DocumentText" size={16} />
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Requirements
                    </p>
                    <Badge className="ml-auto" variant="outline">{service.requirements.length}</Badge>
                  </div>
                  <div className="space-y-2">
                    {service.requirements.length > 0 ? (
                      service.requirements.map((r, i) => (
                        <div
                          className="group flex items-start justify-between gap-3 rounded-lg border border-border px-4 py-3 transition-colors hover:bg-muted/30"
                          key={r.id ?? i}
                        >
                          <div className="min-w-0">
                            <div className="mb-2 flex flex-wrap items-center gap-2">
                              {r.type ? <Badge variant="outline">{formatLabel(r.type)}</Badge> : null}
                              {r.priority ? (
                                <Badge variant={r.priority === "CRITICAL" || r.priority === "HIGH" ? "warning" : "outline"}>
                                  {r.priority}
                                </Badge>
                              ) : null}
                              {r.needsHumanReview ? <Badge variant="warning">Review</Badge> : null}
                            </div>
                            {r.description ? (
                              <p className="text-sm leading-relaxed text-muted-foreground">{r.description}</p>
                            ) : null}
                          </div>
                          <Button
                            className="shrink-0 opacity-0 transition-opacity group-hover:opacity-100"
                            onClick={() =>
                              updateMutation.mutate({
                                serviceRequirementId: service.id,
                                fields: {
                                  requirements: service.requirements.filter((_, j) => j !== i),
                                },
                              })
                            }
                            size="icon"
                            variant="ghost"
                          >
                            <Icon name="CloseCircle" size={14} />
                          </Button>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground">No planning requirements recorded.</p>
                    )}
                    <AddRowButton
                      label="Add requirement"
                      onAdd={(value) =>
                        updateMutation.mutate({
                          serviceRequirementId: service.id,
                          fields: {
                            requirements: [
                              ...service.requirements,
                              { id: null, type: null, description: value, source: null, priority: "MEDIUM", needsHumanReview: false },
                            ],
                          },
                        })
                      }
                    />
                  </div>
                </CardContent>
              </Card>

              <Card>
                <CardContent className="space-y-4 py-5">
                  <div className="flex items-center gap-2">
                    <Icon name="DocumentDownload" size={16} />
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Deliverables
                    </p>
                    <Badge className="ml-auto" variant="outline">{service.deliverables.length}</Badge>
                  </div>
                  <div className="space-y-2">
                    {service.deliverables.length > 0 ? (
                      service.deliverables.map((d, i) => (
                        <div
                          className="group flex items-start justify-between gap-3 rounded-lg border border-border px-4 py-3 transition-colors hover:bg-muted/30"
                          key={d.id ?? i}
                        >
                          <div className="min-w-0 space-y-1">
                            <p className="text-sm font-medium text-foreground">{d.name ?? "Untitled"}</p>
                            {d.description ? (
                              <p className="text-xs text-muted-foreground">{d.description}</p>
                            ) : null}
                          </div>
                          <div className="flex shrink-0 items-center gap-2">
                            {d.status ? (
                              <Badge variant={d.status === "MISSING" ? "danger" : "outline"}>
                                {formatLabel(d.status)}
                              </Badge>
                            ) : null}
                            <Button
                              className="opacity-0 transition-opacity group-hover:opacity-100"
                              onClick={() =>
                                updateMutation.mutate({
                                  serviceRequirementId: service.id,
                                  fields: {
                                    deliverables: service.deliverables.filter((_, j) => j !== i),
                                  },
                                })
                              }
                              size="icon"
                              variant="ghost"
                            >
                              <Icon name="CloseCircle" size={14} />
                            </Button>
                          </div>
                        </div>
                      ))
                    ) : (
                      <p className="text-sm text-muted-foreground">No planning deliverables recorded.</p>
                    )}
                    <AddRowButton
                      label="Add deliverable"
                      onAdd={(value) =>
                        updateMutation.mutate({
                          serviceRequirementId: service.id,
                          fields: {
                            deliverables: [
                              ...service.deliverables,
                              { id: null, serviceId: null, name: value, description: null, dueDate: null, status: "MISSING", phase: "PLANNING", dependsOn: [] },
                            ],
                          },
                        })
                      }
                    />
                  </div>
                </CardContent>
              </Card>
            </div>

            {/* ---- Linked signals ---- */}
            <Card>
              <CardContent className="space-y-5 py-5">
                <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                  <Icon className="mr-1 inline" name="Element3" size={12} />
                  Linked planning signals
                </p>
                <div className="grid gap-5 sm:grid-cols-3">
                  <LinkedGroup
                    icon="AlertTriangle"
                    iconClass="text-danger"
                    title="Risks"
                    items={linkedRisks.map((r) => r.risk)}
                    emptyLabel="No linked risks"
                  />
                  <LinkedGroup
                    icon="InfoCircle"
                    iconClass="text-warning"
                    title="Missing fields"
                    items={linkedMissingFields.map(
                      (f) => f.question ?? formatFieldPath(f.fieldPath),
                    )}
                    emptyLabel="No linked missing fields"
                  />
                  <LinkedGroup
                    icon="FolderOpen"
                    iconClass="text-info"
                    title="Plan links"
                    items={[
                      ...service.budgetLineIds.map((id) => `Budget: ${id}`),
                      ...service.programmeItemIds.map((id) => `Programme: ${id}`),
                    ]}
                    emptyLabel="No budget or programme links"
                  />
                </div>
              </CardContent>
            </Card>

            {/* ---- Dependencies ---- */}
            <Card>
              <CardContent className="space-y-4 py-5">
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <Icon name="Diagram" size={16} />
                    <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
                      Dependencies
                    </p>
                    <Badge variant="outline">{dependencies.length}</Badge>
                  </div>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/events/${eventId}/planning/graph`}>
                      <Icon name="Diagram" size={14} />
                      Open graph
                    </Link>
                  </Button>
                </div>
                {dependencies.length > 0 ? (
                  <div className="space-y-2">
                    {dependencies.map((dep) => {
                      const serviceRef = service.serviceCode ?? service.id;
                      const isSource =
                        (dep.fromType === "SERVICE" && dep.fromId === serviceRef) ||
                        dep.fromNode === service.label;
                      return (
                        <div
                          className="rounded-lg border border-border px-4 py-3 transition-colors hover:bg-muted/30"
                          key={dep.id}
                        >
                          <div className="flex flex-wrap items-center gap-2">
                            <Badge variant="outline">{dep.dependencyType}</Badge>
                            <Badge variant={dep.criticality === "CRITICAL" ? "danger" : "outline"}>
                              {dep.criticality}
                            </Badge>
                            <span className="text-sm text-muted-foreground">
                              {isSource
                                ? `${service.label} enables ${dep.toNode}`
                                : `${service.label} waits for ${dep.fromNode}`}
                            </span>
                          </div>
                          {dep.reason ? (
                            <p className="mt-2 text-xs text-muted-foreground">{dep.reason}</p>
                          ) : null}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="text-sm text-muted-foreground">No dependencies wired to this service.</p>
                )}
              </CardContent>
            </Card>
          </div>
        );
      }}
    </EventWorkspaceShell>
  );
}

/* ---- Scope column ---- */

function ScopeColumn({
  field,
  items: propItems,
  service,
  title,
  tone,
  updateMutation,
}: {
  readonly field: string;
  readonly items: readonly string[];
  readonly service: PlanningServiceNode;
  readonly title: string;
  readonly tone: "success" | "warning" | "muted" | "info";
  readonly updateMutation: ReturnType<typeof useUpdateServiceRequirementMutation>;
}) {
  const [items, setItems] = useState<readonly string[]>(propItems);
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");

  useEffect(() => {
    setItems(propItems);
  }, [propItems]);

  const persist = useCallback(
    (updated: string[]) => {
      setItems(updated);
      updateMutation.mutate({
        serviceRequirementId: service.id,
        fields: { scope: { ...service.scope!, [field]: updated } },
      });
    },
    [field, service.id, service.scope, updateMutation],
  );

  const handleAdd = useCallback(() => {
    const trimmed = draft.trim();
    if (!trimmed) return;
    persist([...items, trimmed]);
    setDraft("");
    setAdding(false);
  }, [draft, items, persist]);

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
          {title} <span className="ml-1 font-normal text-muted-foreground/60">({items.length})</span>
        </p>
        <Button
          className="size-5"
          onClick={() => setAdding(true)}
          size="icon"
          variant="ghost"
        >
          <Icon name="Add" size={12} />
        </Button>
      </div>
      {items.length > 0 ? (
        <div className="flex flex-wrap gap-1">
          {items.map((item, i) => (
            <span
              className={cn(
                'group/badge inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[11px] leading-4 transition-colors',
                tone === 'success' && 'bg-success-50 text-success',
                tone === 'warning' && 'bg-warning-50 text-warning',
                tone === 'info' && 'bg-info-50 text-info',
                tone === 'muted' && 'bg-muted text-muted-foreground',
              )}
              key={i}
            >
              {item}
              <Button
                className="ml-0.5 size-3 opacity-0 transition-opacity group-hover/badge:opacity-100"
                onClick={() => persist(items.filter((_, j) => j !== i))}
                size="icon"
                variant="ghost"
              >
                <Icon name="CloseCircle" size={8} />
              </Button>
            </span>
          ))}
        </div>
      ) : (
        <p className="text-xs italic text-muted-foreground/60">None</p>
      )}
      {adding ? (
        <div className="flex items-center gap-1">
          <input
            autoFocus
            className="h-7 min-w-0 flex-1 rounded border border-border bg-background px-2 text-xs outline-none focus:border-ring"
            onBlur={handleAdd}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter") handleAdd();
              if (e.key === "Escape") setAdding(false);
            }}
            placeholder="Type and press Enter..."
            value={draft}
          />
        </div>
      ) : null}
    </div>
  );
}

/* ---- Add row button ---- */

function AddRowButton({
  label,
  onAdd,
}: {
  readonly label: string;
  readonly onAdd: (value: string) => void;
}) {
  const [adding, setAdding] = useState(false);
  const [draft, setDraft] = useState("");

  if (!adding) {
    return (
      <Button
        className="w-full"
        onClick={() => setAdding(true)}
        size="sm"
        variant="ghost"
      >
        <Icon name="Add" size={14} />
        {label}
      </Button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <input
        autoFocus
        className="h-8 min-w-0 flex-1 rounded border border-border bg-background px-3 text-sm outline-none focus:border-ring"
        onBlur={() => { onAdd(draft); setDraft(""); setAdding(false); }}
        onChange={(e) => setDraft(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === "Enter") { onAdd(draft); setDraft(""); setAdding(false); }
          if (e.key === "Escape") { setDraft(""); setAdding(false); }
        }}
        placeholder="Type and press Enter..."
        value={draft}
      />
      <Button
        className="size-7"
        onClick={() => { setDraft(""); setAdding(false); }}
        size="icon"
        variant="ghost"
      >
        <Icon name="CloseCircle" size={14} />
      </Button>
    </div>
  );
}

/* ---- Linked group helper ---- */

function LinkedGroup({
  icon,
  iconClass,
  title,
  items,
  emptyLabel,
}: {
  readonly icon: string;
  readonly iconClass: string;
  readonly title: string;
  readonly items: readonly string[];
  readonly emptyLabel: string;
}) {
  return (
    <div className="space-y-3">
      <p className="text-xs font-medium uppercase tracking-wide text-muted-foreground">
        <Icon className={`mr-1 inline ${iconClass}`} name={icon as never} size={12} />
        {title}
      </p>
      {items.length > 0 ? (
        <div className="flex flex-wrap gap-2">
          {items.map((item) => (
            <Badge key={item} variant="outline">{item}</Badge>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{emptyLabel}</p>
      )}
    </div>
  );
}

function ServiceDetailLoadingState() {
  return (
    <div className="space-y-6 px-6 py-8">
      <Skeleton className="h-4 w-48" />
      <Skeleton className="h-8 w-96" />
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
        <Skeleton className="h-24 rounded-xl" />
      </div>
      <Skeleton className="h-48 rounded-xl" />
      <div className="grid gap-6 lg:grid-cols-2">
        <Skeleton className="h-40 rounded-xl" />
        <Skeleton className="h-40 rounded-xl" />
      </div>
    </div>
  );
}
