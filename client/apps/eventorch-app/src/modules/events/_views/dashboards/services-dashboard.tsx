"use client";

import { Gantt } from "@eventorch/ui/lib/gantt";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@eventorch/ui/components/tabs";
import { Button } from "@eventorch/ui/components/button";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetTitle,
} from "@eventorch/ui/components/sheet";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@eventorch/ui/components/table";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useEffect, useMemo, useState } from "react";
import {
  useAddPlanningDependencyMutation,
  useDeleteServiceMutation,
  useDuplicateServiceMutation,
  usePlanningDashboardSnapshotByEvent,
  useRemoveWorkstreamMutation,
  useUpdateServiceRequirementMutation,
  useUpdateWorkstreamMutation,
} from "../../hooks/use-corporate-plan";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import type { PlanningWorkstreamNode } from "../../types/corporate-planning";
import { EditWorkstreamDialog } from "./shared/edit-workstream-dialog";
import type { PlanningServiceNode } from "../../types/corporate-planning";
import {
  ServiceEditForm,
  toServiceUpdateFields,
  type DependencyType,
  type Priority,
  type ServiceOption,
  type WorkstreamOption,
} from "../planning/service-edit-form";
import { DesignShell } from "./shared/design-shell";
import type {
  EventorchData,
  EventorchService,
  EventorchTone,
} from "./shared/design-types";
import {
  pillClass,
  readableStatus,
  streamClass,
  toneClass,
} from "./shared/design-utils";

type ServiceFilter = "all" | EventorchTone | string;

function ServiceDrawer({
  open,
  onOpenChange,
  service,
  data,
  rawService,
  workstreamOptions,
  approved,
  eventId,
  planId,
}: {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly service: EventorchService | null;
  readonly data: EventorchData;
  readonly rawService: PlanningServiceNode | undefined;
  readonly workstreamOptions: readonly WorkstreamOption[];
  readonly approved: boolean;
  readonly eventId: string | undefined;
  readonly planId: string | undefined;
}) {
  const [editing, setEditing] = useState(false);
  const router = useRouter();
  const updateService = useUpdateServiceRequirementMutation(eventId, planId);
  const addDependency = useAddPlanningDependencyMutation(eventId, planId);
  const serviceOptions = useMemo<readonly ServiceOption[]>(
    () =>
      data.services
        .filter((item) => item.id !== rawService?.id)
        .map((item) => ({ id: item.id, label: item.name })),
    [data.services, rawService?.id],
  );

  // Drop back to read mode whenever a different service is selected (or the
  // sheet is reused for another row) so a stale edit form never carries over.
  useEffect(() => {
    setEditing(false);
  }, [service?.id]);

  const workstream = service
    ? data.workstreams.find((item) => item.id === service.workstreamId)
    : undefined;
  const linkedRisks = service
    ? data.risks.filter((risk) => risk.serviceCode === service.code)
    : [];
  const canEdit = !approved && rawService !== undefined;

  return (
    <Sheet onOpenChange={onOpenChange} open={open}>
      <SheetContent
        className="w-[520px] max-w-[100vw] sm:max-w-[520px] gap-0 overflow-y-auto bg-paper border-rule p-0 shadow-sh-3"
        side="right"
      >
        {service ? (
          <>
            <div className="pt-[34px] pb-6 px-7 border-b border-rule">
              <div className="text-ink-5 font-mono text-[11px] tracking-[0.08em] uppercase">
                {service.code} - {service.category}
              </div>
              <SheetTitle className="font-serif text-[30px] font-medium leading-[1.1] text-ink my-2">
                {service.name}
              </SheetTitle>
              <SheetDescription className="text-[13px] leading-[1.5] text-ink-4">
                {service.scope}
              </SheetDescription>
              <div className="flex items-center gap-2 mt-4">
                <Button
                  type="button"
                  variant="primaryOutline"
                  onClick={() => {
                    if (eventId && rawService) {
                      router.push(
                        `/events/${eventId}/planning/services/${rawService.id}/workspace`,
                      );
                    }
                  }}
                >
                  <Icon name="Briefcase" size={14} className="mr-1.5" />
                  Open workspace
                </Button>
              </div>
              <div className="flex flex-wrap gap-2 mt-3.5">
                <span
                  className={`inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-[11px] font-medium whitespace-nowrap ${pillClass(service.tone)}`}
                >
                  {readableStatus(service.tone)}
                </span>
                {workstream ? (
                  <span className="inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-[11px] font-medium whitespace-nowrap bg-paper-2 border border-rule text-ink-3">
                    <span
                      className={`inline-block flex-shrink-0 w-2 h-2 rounded-full ${streamClass(workstream.tone)}`}
                    />
                    {workstream.name}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-[11px] font-medium whitespace-nowrap bg-paper-2 border border-rule text-ink-3">
                  Readiness {service.readiness}%
                </span>
              </div>
            </div>
            <div className="p-6 px-7 pb-[34px]">
              {editing && rawService ? (
                <ServiceEditForm
                  values={{
                    serviceName: rawService.label,
                    category: rawService.category,
                    description: rawService.description ?? "",
                    riskIfMissing: rawService.riskIfMissing ?? "",
                    status: rawService.status,
                    priority: rawService.priority as Priority,
                    timing: rawService.timing,
                    workstreamId: rawService.workstreamId,
                    owner: rawService.owner,
                    provider: rawService.provider,
                    scope: rawService.scope,
                    requirements: rawService.requirements,
                    deliverables: rawService.deliverables,
                    acceptanceCriteria: rawService.acceptanceCriteria,
                    constraints: rawService.constraints,
                    timingDetails: rawService.timingDetails,
                    serviceDependencies: rawService.serviceDependencies,
                    newDependency: null,
                  }}
                  services={serviceOptions}
                  workstreams={workstreamOptions}
                  saving={updateService.isPending || addDependency.isPending}
                  onCancel={() => setEditing(false)}
                  onSave={(values) => {
                    if (!eventId) return;
                    updateService.mutate(
                      {
                        serviceRequirementId: rawService.id,
                        fields: toServiceUpdateFields(values),
                      },
                      {
                        onSuccess: () => {
                          if (!values.newDependency) {
                            setEditing(false);
                            return;
                          }
                          addDependency.mutate(
                            {
                              eventId,
                              data: {
                                upstreamServiceId:
                                  values.newDependency.upstreamServiceId,
                                downstreamServiceId: rawService.id,
                                dependencyType: values.newDependency
                                  .dependencyType as DependencyType,
                                isBlocking:
                                  values.newDependency.criticality !== "MEDIUM",
                                lagDays: 0,
                                critical:
                                  values.newDependency.criticality ===
                                  "CRITICAL",
                                reason: values.newDependency.reason,
                              },
                            },
                            { onSuccess: () => setEditing(false) },
                          );
                        },
                      },
                    );
                  }}
                />
              ) : (
                <>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="p-3 rounded-md bg-eo-card border border-rule">
                      <div className="text-ink-4 text-[10px] uppercase tracking-[0.12em] mb-1">
                        Owner
                      </div>
                      <div className="text-[13.5px] font-medium text-ink">
                        {service.owner}
                      </div>
                    </div>
                    <div className="p-3 rounded-md bg-eo-card border border-rule">
                      <div className="text-ink-4 text-[10px] uppercase tracking-[0.12em] mb-1">
                        Provider
                      </div>
                      <div className="text-[13.5px] font-medium text-ink">
                        {service.provider}
                      </div>
                    </div>
                    <div className="p-3 rounded-md bg-eo-card border border-rule">
                      <div className="text-ink-4 text-[10px] uppercase tracking-[0.12em] mb-1">
                        Workstream
                      </div>
                      <div className="text-[13.5px] font-medium text-ink">
                        {workstream?.name ?? "Unassigned"}
                      </div>
                    </div>
                    <div className="p-3 rounded-md bg-eo-card border border-rule">
                      <div className="text-ink-4 text-[10px] uppercase tracking-[0.12em] mb-1">
                        Linked risks
                      </div>
                      <div className="text-[13.5px] font-medium text-ink">
                        {linkedRisks.length} open
                      </div>
                    </div>
                  </div>

                  {canEdit ? (
                    <div className="mt-4 flex justify-end">
                      <Button
                        type="button"
                        variant="primaryOutline"
                        onClick={() => setEditing(true)}
                      >
                        Edit
                      </Button>
                    </div>
                  ) : null}

                  <div className="mt-6">
                    <h4 className="font-serif text-[18px] font-medium text-ink m-0 mb-2.5">
                      Requirements
                    </h4>
                    {service.requirements.length ? (
                      <ul className="grid gap-[7px] m-0 p-0">
                        {service.requirements.map((item) => (
                          <li
                            className="flex items-baseline gap-2 text-[13px] text-ink-3 list-none"
                            key={item}
                          >
                            <span className="w-[5px] h-[5px] rounded-full bg-accent flex-shrink-0 mt-[-1px]" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-ink-3 text-[13px]">
                        No requirements have been recorded for this service yet.
                      </p>
                    )}
                  </div>

                  <div className="mt-6">
                    <h4 className="font-serif text-[18px] font-medium text-ink m-0 mb-2.5">
                      Deliverables
                    </h4>
                    {service.deliverables.length ? (
                      <ul className="grid gap-[7px] m-0 p-0">
                        {service.deliverables.map((item) => (
                          <li
                            className="flex items-baseline gap-2 text-[13px] text-ink-3 list-none"
                            key={item}
                          >
                            <span className="w-[5px] h-[5px] rounded-full bg-accent flex-shrink-0 mt-[-1px]" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-ink-3 text-[13px]">
                        No deliverables have been recorded for this service yet.
                      </p>
                    )}
                  </div>

                  <div className="mt-6">
                    <h4 className="font-serif text-[18px] font-medium text-ink m-0 mb-2.5">
                      Acceptance criteria
                    </h4>
                    {service.acceptanceCriteria.length ? (
                      <ul className="grid gap-[7px] m-0 p-0">
                        {service.acceptanceCriteria.map((item) => (
                          <li
                            className="flex items-baseline gap-2 text-[13px] text-ink-3 list-none"
                            key={item}
                          >
                            <span className="w-[5px] h-[5px] rounded-full bg-accent flex-shrink-0 mt-[-1px]" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-ink-3 text-[13px]">
                        No acceptance criteria have been defined for this
                        service yet.
                      </p>
                    )}
                  </div>

                  <div className="mt-6">
                    <h4 className="font-serif text-[18px] font-medium text-ink m-0 mb-2.5">
                      Constraints
                    </h4>
                    {service.constraints.length ? (
                      <ul className="grid gap-2 m-0 p-0">
                        {service.constraints.map((item, index) => (
                          <li
                            key={index}
                            className="flex flex-col gap-0.5 list-none"
                          >
                            <span className="text-[13px] text-ink-3">
                              {item.description}
                            </span>
                            {(item.type ?? item.severity) ? (
                              <span className="text-[11px] text-ink-4">
                                {[item.type, item.severity]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-ink-3 text-[13px]">
                        No constraints have been defined for this service yet.
                      </p>
                    )}
                  </div>

                  <div className="mt-6">
                    <h4 className="font-serif text-[18px] font-medium text-ink m-0 mb-2.5">
                      Dependencies
                    </h4>
                    {service.dependencies.length ? (
                      <ul className="grid gap-[7px] m-0 p-0">
                        {service.dependencies.map((item) => (
                          <li
                            className="flex items-baseline gap-2 text-[13px] text-ink-3 list-none"
                            key={item}
                          >
                            <span className="w-[5px] h-[5px] rounded-full bg-accent flex-shrink-0 mt-[-1px]" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-ink-3 text-[13px]">
                        No service dependencies are recorded for this service.
                      </p>
                    )}
                  </div>
                </>
              )}
            </div>
          </>
        ) : null}
      </SheetContent>
    </Sheet>
  );
}

function ServiceTableRow({
  service,
  workstream,
  approved,
  planId,
  eventId,
  onOpen,
}: {
  readonly service: EventorchService;
  readonly workstream:
    | { readonly name: string; readonly tone: string }
    | undefined;
  readonly approved: boolean;
  readonly planId: string | undefined;
  readonly eventId: string | undefined;
  readonly onOpen: () => void;
}) {
  const duplicate = useDuplicateServiceMutation(eventId, planId);
  const deleteService = useDeleteServiceMutation(eventId, planId);
  const canAct = !approved && planId !== undefined;

  return (
    <TableRow
      className="cursor-pointer hover:bg-paper transition-[background] duration-160"
      onClick={onOpen}
    >
      <TableCell className="text-ink-5 font-mono text-xs tracking-widest">
        {service.code}
      </TableCell>
      <TableCell>
        <div className="text-sm font-semibold text-ink">{service.name}</div>
        <span className="block text-xs font-normal text-ink-4 leading-snug mt-0.5">
          {service.scope}
        </span>
      </TableCell>
      <TableCell className="text-sm">
        <div className="flex items-center gap-2 min-w-0">
          {workstream ? (
            <span
              className={`inline-block flex-shrink-0 w-2 h-2 rounded-full ${streamClass(workstream.tone)}`}
            />
          ) : null}
          {service.category}
        </div>
      </TableCell>
      <TableCell className="text-sm">
        <div className="flex items-center gap-2 min-w-0">
          <span className="grid place-items-center w-6 h-6 rounded-full bg-accent-tint border border-rule text-accent-ink text-xs font-semibold">
            {service.ownerInitials}
          </span>
          {service.owner}
        </div>
      </TableCell>
      <TableCell className="text-sm text-ink-3">{service.provider}</TableCell>
      <TableCell>
        <div className="grid grid-cols-[minmax(70px,1fr)_28px] items-center gap-2">
          <div className="h-1 rounded-full overflow-hidden bg-rule">
            <span
              className={`block h-full rounded-full ${toneClass(service.tone)}`}
              style={{ width: `${service.readiness}%` }}
            />
          </div>
          <span className="font-mono tabular-nums text-xs text-ink-3">
            {service.readiness}
          </span>
        </div>
      </TableCell>
      <TableCell className="text-right">
        <span
          className={`inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-xs font-medium whitespace-nowrap ${pillClass(service.tone)}`}
        >
          {readableStatus(service.tone)}
        </span>
      </TableCell>
      <TableCell className="text-right" onClick={(e) => e.stopPropagation()}>
        <DropdownMenu>
          <DropdownMenuTrigger asChild>
            <button
              type="button"
              aria-label="Service actions"
              className="grid place-items-center w-7 h-7 rounded text-ink-4 hover:text-ink hover:bg-eo-card transition-colors"
            >
              <Icon name="MoreHorizontal" size={15} />
            </button>
          </DropdownMenuTrigger>
          <DropdownMenuContent align="end">
            <DropdownMenuItem onClick={onOpen}>View details</DropdownMenuItem>
            {canAct ? (
              <>
                <DropdownMenuItem
                  disabled={duplicate.isPending}
                  onClick={() => duplicate.mutate(service.id)}
                >
                  {duplicate.isPending ? "Duplicating…" : "Duplicate"}
                </DropdownMenuItem>
                <DropdownMenuSeparator />
                <DropdownMenuItem
                  className="text-destructive focus:text-destructive"
                  disabled={deleteService.isPending}
                  onClick={() => deleteService.mutate(service.id)}
                >
                  {deleteService.isPending ? "Deleting…" : "Delete"}
                </DropdownMenuItem>
              </>
            ) : null}
          </DropdownMenuContent>
        </DropdownMenu>
      </TableCell>
    </TableRow>
  );
}

function ServiceRows({ data }: { readonly data: EventorchData }) {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  // Same query key as DesignShell, so React Query serves the cached snapshot
  // (no extra request). The raw nodes carry the editable fields the projected
  // EventorchService shape drops.
  const snapshot = usePlanningDashboardSnapshotByEvent(eventId).data;
  const planId = snapshot?.overview.planId;
  const approved = snapshot?.overview.status === "PLANNING_APPROVED";

  const searchParams = useSearchParams();
  const [filter, setFilter] = useState<ServiceFilter>("all");
  // Track the selection by id and re-derive the service from the live snapshot data, so an edit
  // saved in the drawer is reflected immediately on refetch (storing the object by value would
  // leave the read-only view stale until the drawer is reopened).
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    searchParams.get("service"),
  );
  const [editingWorkstream, setEditingWorkstream] =
    useState<PlanningWorkstreamNode | null>(null);
  const updateWorkstream = useUpdateWorkstreamMutation(eventId, planId);
  const removeWorkstream = useRemoveWorkstreamMutation(eventId, planId);
  const selected = selectedId
    ? (data.services.find((service) => service.id === selectedId) ?? null)
    : null;
  const filtered = useMemo(() => {
    if (filter === "all") return data.services;
    if (filter === "risk" || filter === "warn" || filter === "ok") {
      return data.services.filter((service) => service.tone === filter);
    }
    return data.services.filter((service) => service.workstreamId === filter);
  }, [data.services, filter]);

  const rawServiceById = useMemo(() => {
    const map = new Map<string, PlanningServiceNode>();
    for (const node of snapshot?.serviceGraph.nodes ?? []) {
      map.set(node.id, node);
    }
    return map;
  }, [snapshot]);

  // Workstream edit options key on the workstream code (slug). Persisted
  // service.workstreamId equals a workstream code, so the select round-trips
  // the selected value back to the same id space the server stores.
  const workstreamOptions = useMemo<readonly WorkstreamOption[]>(
    () =>
      (snapshot?.workstreams ?? []).map((workstream) => ({
        id: workstream.code ?? workstream.id,
        label: workstream.name,
      })),
    [snapshot],
  );

  return (
    <>
      <div className="flex gap-1.5 px-10 border-b border-rule bg-paper overflow-x-auto hide-scrollbar">
        <button
          className={`inline-flex items-center gap-2 h-11 px-2 text-[13px] whitespace-nowrap border-b-2 bg-transparent cursor-pointer ${filter === "all" ? "text-ink border-b-accent" : "text-ink-4 border-transparent"}`}
          onClick={() => setFilter("all")}
          type="button"
        >
          All{" "}
          <span className="rounded-full bg-paper-2 border border-rule text-ink-4 font-mono text-[10px] px-1.5 py-0.5">
            {data.services.length}
          </span>
        </button>
        <button
          className={`inline-flex items-center gap-2 h-11 px-2 text-[13px] whitespace-nowrap border-b-2 bg-transparent cursor-pointer ${filter === "risk" ? "text-ink border-b-accent" : "text-ink-4 border-transparent"}`}
          onClick={() => setFilter("risk")}
          type="button"
        >
          Needs attention
          <span className="rounded-full bg-paper-2 border border-rule text-ink-4 font-mono text-[10px] px-1.5 py-0.5">
            {data.services.filter((service) => service.tone === "risk").length}
          </span>
        </button>
        <button
          className={`inline-flex items-center gap-2 h-11 px-2 text-[13px] whitespace-nowrap border-b-2 bg-transparent cursor-pointer ${filter === "warn" ? "text-ink border-b-accent" : "text-ink-4 border-transparent"}`}
          onClick={() => setFilter("warn")}
          type="button"
        >
          In progress
          <span className="rounded-full bg-paper-2 border border-rule text-ink-4 font-mono text-[10px] px-1.5 py-0.5">
            {data.services.filter((service) => service.tone === "warn").length}
          </span>
        </button>
        {data.workstreams.map((workstream) => {
          const isActive = filter === workstream.id;
          const snapshotWorkstream =
            snapshot?.workstreams.find(
              (w) => (w.code ?? w.id) === workstream.id,
            ) ?? null;
          return (
            <div key={workstream.id} className="flex items-center">
              <button
                className={`inline-flex items-center gap-2 h-11 px-2 text-[13px] whitespace-nowrap border-b-2 bg-transparent cursor-pointer ${isActive ? "text-ink border-b-accent" : "text-ink-4 border-transparent"}`}
                onClick={() => setFilter(workstream.id)}
                type="button"
              >
                {workstream.name}{" "}
                <span className="rounded-full bg-paper-2 border border-rule text-ink-4 font-mono text-[10px] px-1.5 py-0.5">
                  {workstream.services}
                </span>
              </button>
              {isActive && !approved && snapshotWorkstream && (
                <button
                  type="button"
                  aria-label="Edit workstream"
                  className="grid place-items-center w-6 h-6 rounded text-ink-4 hover:text-ink hover:bg-eo-card transition-colors duration-120 ml-0.5 mb-[-2px]"
                  onClick={() => setEditingWorkstream(snapshotWorkstream)}
                >
                  <Icon name="Pencil" size={13} />
                </button>
              )}
            </div>
          );
        })}
      </div>

      <div className="px-10 pb-14 pt-6">
        <div className="flex items-center gap-2 mb-4">
          <span className="inline-flex items-center gap-[7px] h-[30px] px-2.5 rounded-full bg-eo-card border border-rule text-ink-3 text-[12.5px]">
            <Icon name="Filter" size={12} />
            Server snapshot
            <span className="text-accent font-semibold">{filtered.length}</span>
          </span>
          <div className="flex-1" />
          <span className="text-ink-4 text-[12px]">
            {filtered.length} services
          </span>
        </div>

        <div className="bg-eo-card border border-rule rounded-lg">
          <Table className="min-w-[980px]">
            <TableHeader>
              <TableRow className="bg-paper-2 hover:bg-paper-2">
                <TableHead className="text-ink-4 text-xs uppercase tracking-widest font-semibold w-[90px]">
                  Code
                </TableHead>
                <TableHead className="text-ink-4 text-xs uppercase tracking-widest font-semibold">
                  Service
                </TableHead>
                <TableHead className="text-ink-4 text-xs uppercase tracking-widest font-semibold">
                  Category
                </TableHead>
                <TableHead className="text-ink-4 text-xs uppercase tracking-widest font-semibold">
                  Owner
                </TableHead>
                <TableHead className="text-ink-4 text-xs uppercase tracking-widest font-semibold">
                  Provider
                </TableHead>
                <TableHead className="text-ink-4 text-xs uppercase tracking-widest font-semibold">
                  Readiness
                </TableHead>
                <TableHead className="text-ink-4 text-xs uppercase tracking-widest font-semibold text-right">
                  Status
                </TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length ? (
                filtered.map((service) => {
                  const workstream = data.workstreams.find(
                    (item) => item.id === service.workstreamId,
                  );

                  return (
                    <ServiceTableRow
                      key={service.id}
                      service={service}
                      workstream={workstream}
                      approved={approved}
                      planId={planId}
                      eventId={eventId}
                      onOpen={() => setSelectedId(service.id)}
                    />
                  );
                })
              ) : (
                <TableRow>
                  <TableCell className="text-ink-4 text-sm" colSpan={8}>
                    <div className="py-4">
                      No services are present in this snapshot.
                    </div>
                  </TableCell>
                </TableRow>
              )}
            </TableBody>
          </Table>
        </div>
      </div>
      <ServiceDrawer
        approved={approved}
        data={data}
        eventId={eventId}
        onOpenChange={(open) => {
          if (!open) setSelectedId(null);
        }}
        open={selected !== null}
        planId={planId}
        rawService={selectedId ? rawServiceById.get(selectedId) : undefined}
        service={selected}
        workstreamOptions={workstreamOptions}
      />
      <EditWorkstreamDialog
        open={editingWorkstream !== null}
        onOpenChange={(open) => {
          if (!open) setEditingWorkstream(null);
        }}
        initialValues={{
          name: editingWorkstream?.name ?? "",
          description: editingWorkstream?.description ?? "",
          ownerRole: editingWorkstream?.ownerRole ?? "",
        }}
        serviceCount={
          editingWorkstream
            ? data.services.filter(
                (s) =>
                  s.workstreamId ===
                  (editingWorkstream.code ?? editingWorkstream.id),
              ).length
            : 0
        }
        otherWorkstreams={(snapshot?.workstreams ?? [])
          .filter((w) => w.id !== editingWorkstream?.id)
          .map((w) => ({ id: w.id, name: w.name }))}
        saving={updateWorkstream.isPending}
        removing={removeWorkstream.isPending}
        onSave={(values) => {
          if (!editingWorkstream || !planId) return;
          updateWorkstream.mutate(
            {
              workstreamId: editingWorkstream.id,
              fields: {
                name: values.name,
                description: values.description || null,
                ownerRole: values.ownerRole || null,
              },
            },
            { onSuccess: () => setEditingWorkstream(null) },
          );
        }}
        onRemove={(moveToWorkstreamId) => {
          if (!editingWorkstream || !planId) return;
          removeWorkstream.mutate(
            { workstreamId: editingWorkstream.id, moveToWorkstreamId },
            {
              onSuccess: () => {
                setEditingWorkstream(null);
                setFilter("all");
              },
            },
          );
        }}
      />
    </>
  );
}

function ServiceTimeline({ data }: { readonly data: EventorchData }) {
  const schedule = data.schedule;
  const emptyTitle =
    !schedule && data.event.dates === null
      ? "Event dates not set"
      : !schedule
        ? "Planning snapshot unavailable"
        : schedule.lanes.length === 0
          ? "No services to schedule yet"
          : "No timeline data available";
  const emptyBody =
    !schedule && data.event.dates === null
      ? "Set the event start and end dates to generate a service timeline."
      : !schedule
        ? "The planning snapshot has not been generated yet."
        : schedule.lanes.length === 0
          ? "Add services to this plan to see the workstream timeline."
          : "The current snapshot does not contain enough service timing data to render the timeline.";

  return (
    <div className="px-10 pb-14 pt-8">
      <div className="mb-5">
        <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-2">
          Service timeline
        </div>
        <h2 className="font-serif text-[22px] font-normal tracking-[-0.01em] text-ink m-0">
          Workstream schedule
        </h2>
      </div>
      <Gantt
        range={schedule?.range ?? { start: new Date(), end: new Date() }}
        lanes={schedule?.lanes ?? []}
        items={schedule?.items ?? []}
        nowMarker={schedule?.nowMarker}
        granularity="week"
        emptyState={
          <>
            <h3 className="font-serif text-[16px] font-medium text-ink m-0 mb-2">
              {emptyTitle}
            </h3>
            <p className="text-ink-4 text-sm leading-snug m-0">{emptyBody}</p>
          </>
        }
      />
    </div>
  );
}

export function EventorchServicesDashboard() {
  return (
    <DesignShell active="blueprint">
      {(data) => (
        <div className="animate-[eo-fade-in_180ms_ease-out]">
          <div className="px-10 pb-6 pt-8 border-b border-rule">
            <div className="flex justify-between items-end gap-4">
              <div>
                <div className="text-ink-4 text-[10.5px] font-medium tracking-[0.14em] uppercase mb-2">
                  03 - Operational capabilities
                </div>
                <h1 className="font-serif text-[32px] font-normal tracking-[-0.015em] text-ink mb-1.5 m-0">
                  Services
                </h1>
                <p className="text-ink-4 text-[13.5px] max-w-[680px]">
                  Each row is rendered from the service graph nodes returned by
                  the server planning snapshot.
                </p>
              </div>
            </div>
          </div>
          <Tabs defaultValue="services" className="gap-0">
            <TabsList className="h-10.5 w-full justify-start rounded-none border-b border-rule bg-transparent px-10 gap-0">
              <TabsTrigger
                value="services"
                className="h-full rounded-none px-4 text-sm font-medium text-ink-4 border-b-2 border-transparent data-[state=active]:text-ink data-[state=active]:border-accent data-[state=active]:bg-transparent data-[state=inactive]:border-transparent"
              >
                Services
              </TabsTrigger>
              <TabsTrigger
                value="timeline"
                className="h-full rounded-none px-4 text-sm font-medium text-ink-4 border-b-2 border-transparent data-[state=active]:text-ink data-[state=active]:border-accent data-[state=active]:bg-transparent data-[state=inactive]:border-transparent"
              >
                Timeline
              </TabsTrigger>
            </TabsList>
            <TabsContent value="services" className="mt-0">
              <ServiceRows data={data} />
            </TabsContent>
            <TabsContent value="timeline" className="mt-0">
              <ServiceTimeline data={data} />
            </TabsContent>
          </Tabs>
        </div>
      )}
    </DesignShell>
  );
}
