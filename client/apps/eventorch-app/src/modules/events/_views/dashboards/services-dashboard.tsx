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
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@eventorch/ui/components/select";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { Fragment, useEffect, useMemo, useState } from "react";
import {
  useAddPlanningDependencyMutation,
  useDeleteServiceMutation,
  useDuplicateServiceMutation,
  usePlanningDashboardSnapshotByEvent,
  useRemoveWorkstreamMutation,
  useUpdateServiceRequirementMutation,
  useUpdateWorkstreamMutation,
} from "../../hooks/use-corporate-plan";
import { useEventTeamMembers } from "../../hooks/use-planner-event";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import type {
  EventTeamMemberResponse,
  PlanningWorkstreamNode,
} from "../../types/corporate-planning";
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
  EventorchWorkstream,
} from "./shared/design-types";
import {
  pillClass,
  readableStatus,
  streamClass,
  toneClass,
} from "./shared/design-utils";
type ServiceFilter = "all" | "risk" | "warn";

// ─── Service drawer ──────────────────────────────────────────────────────────

function ServiceDrawer({
  open,
  onOpenChange,
  service,
  data,
  rawService,
  workstreamOptions,
  teamMembers,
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
  readonly teamMembers: readonly EventTeamMemberResponse[];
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

  // Drop back to read mode whenever a different service is selected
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
              <div className="text-ink-5 font-mono text-xs tracking-wide uppercase">
                {service.code} - {service.category}
              </div>
              <SheetTitle className="font-serif text-3xl font-medium leading-tight text-ink my-2">
                {service.name}
              </SheetTitle>
              <SheetDescription className="text-sm leading-[1.5] text-ink-4">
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
                  className={`inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-xs font-medium whitespace-nowrap ${pillClass(service.tone)}`}
                >
                  {readableStatus(service.tone)}
                </span>
                {workstream ? (
                  <span className="inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-xs font-medium whitespace-nowrap bg-paper-2 border border-rule text-ink-3">
                    <span
                      className={`inline-block flex-shrink-0 w-2 h-2 rounded-full ${streamClass(workstream.tone)}`}
                    />
                    {workstream.name}
                  </span>
                ) : null}
                <span className="inline-flex items-center gap-1.5 h-[22px] px-2 rounded-full text-xs font-medium whitespace-nowrap bg-paper-2 border border-rule text-ink-3">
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
                    <div className="p-3 rounded-md bg-eo-card border border-rule col-span-2">
                      <div className="text-ink-4 text-xs uppercase tracking-widest mb-1.5">
                        Assigned to
                      </div>
                      {canEdit ? (
                        <Select
                          value={service.assignedMember?.id ?? "__none__"}
                          onValueChange={(v) => {
                            if (!rawService) return;
                            updateService.mutate({
                              serviceRequirementId: rawService.id,
                              fields: {
                                assignedTeamMemberId:
                                  v === "__none__" ? null : v,
                              },
                            });
                          }}
                        >
                          <SelectTrigger className="h-8 bg-paper border-rule text-ink text-sm">
                            <SelectValue placeholder="Unassigned" />
                          </SelectTrigger>
                          <SelectContent>
                            <SelectItem value="__none__">
                              <span className="text-ink-4">Unassigned</span>
                            </SelectItem>
                            {teamMembers
                              .filter((m) => m.layer !== "GOVERNANCE")
                              .map((m) => (
                                <SelectItem key={m.id} value={m.id}>
                                  <span className="flex items-center gap-2">
                                    <span className="grid place-items-center w-5 h-5 rounded-full bg-accent-tint border border-rule text-accent-ink text-xs font-semibold shrink-0">
                                      {m.initials}
                                    </span>
                                    {m.name}
                                    {m.role ? (
                                      <span className="text-ink-4 text-xs">
                                        · {m.role}
                                      </span>
                                    ) : null}
                                  </span>
                                </SelectItem>
                              ))}
                          </SelectContent>
                        </Select>
                      ) : (
                        <div className="text-sm font-medium text-ink flex items-center gap-2">
                          {service.assignedMember ? (
                            <>
                              <span className="grid place-items-center w-6 h-6 rounded-full bg-accent-tint border border-rule text-accent-ink text-xs font-semibold shrink-0">
                                {service.assignedMember.initials}
                              </span>
                              {service.assignedMember.name}
                            </>
                          ) : (
                            <span className="text-ink-4">Unassigned</span>
                          )}
                        </div>
                      )}
                    </div>
                    <div className="p-3 rounded-md bg-eo-card border border-rule">
                      <div className="text-ink-4 text-xs uppercase tracking-widest mb-1">
                        Owner
                      </div>
                      <div className="text-sm font-medium text-ink">
                        {service.owner}
                      </div>
                    </div>
                    <div className="p-3 rounded-md bg-eo-card border border-rule">
                      <div className="text-ink-4 text-xs uppercase tracking-widest mb-1">
                        Provider
                      </div>
                      <div className="text-sm font-medium text-ink">
                        {service.provider}
                      </div>
                    </div>
                    <div className="p-3 rounded-md bg-eo-card border border-rule">
                      <div className="text-ink-4 text-xs uppercase tracking-widest mb-1">
                        Workstream
                      </div>
                      <div className="text-sm font-medium text-ink">
                        {workstream?.name ?? "Unassigned"}
                      </div>
                    </div>
                    <div className="p-3 rounded-md bg-eo-card border border-rule">
                      <div className="text-ink-4 text-xs uppercase tracking-widest mb-1">
                        Linked risks
                      </div>
                      <div className="text-sm font-medium text-ink">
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
                    <h4 className="font-serif text-lg font-medium text-ink m-0 mb-2.5">
                      Requirements
                    </h4>
                    {service.requirements.length ? (
                      <ul className="grid gap-[7px] m-0 p-0">
                        {service.requirements.map((item) => (
                          <li
                            className="flex items-baseline gap-2 text-sm text-ink-3 list-none"
                            key={item}
                          >
                            <span className="w-[5px] h-[5px] rounded-full bg-accent flex-shrink-0 mt-[-1px]" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-ink-3 text-sm">
                        No requirements have been recorded for this service yet.
                      </p>
                    )}
                  </div>

                  <div className="mt-6">
                    <h4 className="font-serif text-lg font-medium text-ink m-0 mb-2.5">
                      Deliverables
                    </h4>
                    {service.deliverables.length ? (
                      <ul className="grid gap-[7px] m-0 p-0">
                        {service.deliverables.map((item) => (
                          <li
                            className="flex items-baseline gap-2 text-sm text-ink-3 list-none"
                            key={item}
                          >
                            <span className="w-[5px] h-[5px] rounded-full bg-accent flex-shrink-0 mt-[-1px]" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-ink-3 text-sm">
                        No deliverables have been recorded for this service yet.
                      </p>
                    )}
                  </div>

                  <div className="mt-6">
                    <h4 className="font-serif text-lg font-medium text-ink m-0 mb-2.5">
                      Acceptance criteria
                    </h4>
                    {service.acceptanceCriteria.length ? (
                      <ul className="grid gap-[7px] m-0 p-0">
                        {service.acceptanceCriteria.map((item) => (
                          <li
                            className="flex items-baseline gap-2 text-sm text-ink-3 list-none"
                            key={item}
                          >
                            <span className="w-[5px] h-[5px] rounded-full bg-accent flex-shrink-0 mt-[-1px]" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-ink-3 text-sm">
                        No acceptance criteria have been defined for this
                        service yet.
                      </p>
                    )}
                  </div>

                  <div className="mt-6">
                    <h4 className="font-serif text-lg font-medium text-ink m-0 mb-2.5">
                      Constraints
                    </h4>
                    {service.constraints.length ? (
                      <ul className="grid gap-2 m-0 p-0">
                        {service.constraints.map((item, index) => (
                          <li
                            key={index}
                            className="flex flex-col gap-0.5 list-none"
                          >
                            <span className="text-sm text-ink-3">
                              {item.description}
                            </span>
                            {(item.type ?? item.severity) ? (
                              <span className="text-xs text-ink-4">
                                {[item.type, item.severity]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </span>
                            ) : null}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-ink-3 text-sm">
                        No constraints have been defined for this service yet.
                      </p>
                    )}
                  </div>

                  <div className="mt-6">
                    <h4 className="font-serif text-lg font-medium text-ink m-0 mb-2.5">
                      Dependencies
                    </h4>
                    {service.dependencies.length ? (
                      <ul className="grid gap-[7px] m-0 p-0">
                        {service.dependencies.map((item) => (
                          <li
                            className="flex items-baseline gap-2 text-sm text-ink-3 list-none"
                            key={item}
                          >
                            <span className="w-[5px] h-[5px] rounded-full bg-accent flex-shrink-0 mt-[-1px]" />
                            {item}
                          </li>
                        ))}
                      </ul>
                    ) : (
                      <p className="text-ink-3 text-sm">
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

// ─── Grouped table components ────────────────────────────────────────────────

function WorkstreamGroupHeader({
  workstream,
  visibleCount,
  collapsed,
  canEdit,
  onToggle,
  onEdit,
}: {
  readonly workstream: EventorchWorkstream;
  readonly visibleCount: number;
  readonly collapsed: boolean;
  readonly canEdit: boolean;
  readonly onToggle: () => void;
  readonly onEdit: () => void;
}) {
  return (
    <TableRow
      className="bg-paper-2 hover:bg-paper-2 border-y border-rule cursor-pointer select-none"
      onClick={onToggle}
    >
      <TableCell colSpan={7} className="py-2.5 px-4">
        <div className="flex items-center justify-between gap-4">
          {/* Left: identity */}
          <div className="flex items-center gap-2.5 min-w-0">
            <Icon
              name="ChevronRight"
              size={13}
              className={`text-ink-4 transition-transform duration-160 shrink-0 ${collapsed ? "" : "rotate-90"}`}
            />
            <span
              className={`inline-block w-2 h-2 rounded-full flex-shrink-0 ${streamClass(workstream.tone)}`}
            />
            <span className="text-sm font-semibold text-ink truncate">
              {workstream.name}
            </span>
            <span className="text-xs text-ink-5 font-mono shrink-0">
              {visibleCount} service{visibleCount !== 1 ? "s" : ""}
            </span>
          </div>

          {/* Right: progress + lead + edit */}
          <div className="flex items-center gap-3 shrink-0">
            {workstream.lead && (
              <span className="flex items-center gap-1.5 text-xs text-ink-4">
                <span className="grid place-items-center w-5 h-5 rounded-full bg-accent-tint border border-rule text-accent-ink text-xs font-semibold shrink-0">
                  {workstream.lead.initials}
                </span>
                <span className="text-ink-3">{workstream.lead.name}</span>
              </span>
            )}
            {canEdit && (
              <button
                type="button"
                aria-label="Edit workstream"
                className="grid place-items-center w-6 h-6 rounded text-ink-4 hover:text-ink hover:bg-eo-card transition-colors duration-120"
                onClick={(e) => {
                  e.stopPropagation();
                  onEdit();
                }}
              >
                <Icon name="Pencil" size={13} />
              </button>
            )}
          </div>
        </div>
      </TableCell>
    </TableRow>
  );
}

function ServiceTableRow({
  service,
  approved,
  planId,
  eventId,
  onOpen,
}: {
  readonly service: EventorchService;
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
      <TableCell className="text-ink-5 font-mono text-xs tracking-widest pl-10">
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
          <span className="grid place-items-center w-6 h-6 rounded-full bg-accent-tint border border-rule text-accent-ink text-xs font-semibold shrink-0">
            {service.assignedMember?.initials ?? service.ownerInitials}
          </span>
          <span className="min-w-0 truncate">
            {service.assignedMember?.name ?? service.owner}
          </span>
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
      <TableCell
        className="text-right pr-4"
        onClick={(e) => e.stopPropagation()}
      >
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

function MobileServiceCard({
  service,
  onOpen,
}: {
  readonly service: EventorchService;
  readonly onOpen: () => void;
}) {
  return (
    <button
      className="w-full rounded-lg border border-rule bg-eo-card p-4 text-left transition-colors hover:border-accent/40 hover:bg-paper-2"
      onClick={onOpen}
      type="button"
    >
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-mono text-[10px] uppercase tracking-widest text-ink-5">
            {service.code}
          </div>
          <h3 className="mt-1 text-sm font-semibold leading-snug text-ink">
            {service.name}
          </h3>
        </div>
        <span
          className={`inline-flex h-6 shrink-0 items-center rounded-full px-2 text-xs font-medium ${pillClass(service.tone)}`}
        >
          {readableStatus(service.tone)}
        </span>
      </div>

      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-4">
        {service.scope}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-rule pt-3 text-xs">
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-wider text-ink-5">
            Owner
          </div>
          <div className="mt-1 truncate text-ink-3">
            {service.assignedMember?.name ?? service.owner}
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-[10px] uppercase tracking-wider text-ink-5">
            Provider
          </div>
          <div className="mt-1 truncate text-ink-3">
            {service.provider || "Unassigned"}
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-rule">
          <span
            className={`block h-full rounded-full ${toneClass(service.tone)}`}
            style={{ width: `${service.readiness}%` }}
          />
        </div>
        <span className="font-mono text-xs tabular-nums text-ink-3">
          {service.readiness}%
        </span>
      </div>
    </button>
  );
}

// ─── Service rows (grouped) ───────────────────────────────────────────────────

function ServiceRows({ data }: { readonly data: EventorchData }) {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshot = usePlanningDashboardSnapshotByEvent(eventId).data;
  const planId = snapshot?.overview.planId;
  const approved = snapshot?.overview.status === "PLANNING_APPROVED";

  const searchParams = useSearchParams();
  const [filter, setFilter] = useState<ServiceFilter>("all");
  const [selectedId, setSelectedId] = useState<string | null>(() =>
    searchParams.get("service"),
  );
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [editingWorkstream, setEditingWorkstream] =
    useState<PlanningWorkstreamNode | null>(null);

  const updateWorkstream = useUpdateWorkstreamMutation(eventId, planId);
  const removeWorkstream = useRemoveWorkstreamMutation(eventId, planId);
  const { data: teamMembers = [] } = useEventTeamMembers(eventId ?? "");

  const selected = selectedId
    ? (data.services.find((s) => s.id === selectedId) ?? null)
    : null;

  const filteredServices = useMemo<readonly EventorchService[]>(() => {
    if (filter === "all") return data.services;
    return data.services.filter((s) => s.tone === filter);
  }, [data.services, filter]);

  // Group filtered services under their workstream, preserving workstream order.
  const groups = useMemo(() => {
    const byWorkstream = new Map<string, EventorchService[]>();
    for (const service of filteredServices) {
      const key = service.workstreamId || "__unassigned__";
      const bucket = byWorkstream.get(key) ?? [];
      bucket.push(service);
      byWorkstream.set(key, bucket);
    }

    const result: Array<{
      workstream: EventorchWorkstream | null;
      workstreamId: string;
      services: EventorchService[];
    }> = [];

    for (const ws of data.workstreams) {
      const services = byWorkstream.get(ws.id);
      if (services && services.length > 0) {
        result.push({ workstream: ws, workstreamId: ws.id, services });
      }
    }

    const unassigned = byWorkstream.get("__unassigned__");
    if (unassigned && unassigned.length > 0) {
      result.push({
        workstream: null,
        workstreamId: "__unassigned__",
        services: unassigned,
      });
    }

    return result;
  }, [filteredServices, data.workstreams]);

  const rawServiceById = useMemo(() => {
    const map = new Map<string, PlanningServiceNode>();
    for (const node of snapshot?.serviceGraph.nodes ?? []) {
      map.set(node.id, node);
    }
    return map;
  }, [snapshot]);

  const workstreamOptions = useMemo<readonly WorkstreamOption[]>(
    () =>
      (snapshot?.workstreams ?? []).map((ws) => ({
        id: ws.code ?? ws.id,
        label: ws.name,
      })),
    [snapshot],
  );

  function toggleCollapse(id: string) {
    setCollapsedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  const filterCounts = useMemo(
    () => ({
      all: data.services.length,
      risk: data.services.filter((s) => s.tone === "risk").length,
      warn: data.services.filter((s) => s.tone === "warn").length,
    }),
    [data.services],
  );

  const filterLabels: Record<ServiceFilter, string> = {
    all: "All",
    risk: "Needs attention",
    warn: "In progress",
  };

  return (
    <>
      {/* Filter strip */}
      <div className="flex gap-1.5 overflow-x-auto border-b border-rule bg-paper px-4 sm:px-6 lg:px-10">
        {(["all", "risk", "warn"] as const).map((f) => (
          <button
            key={f}
            className={`inline-flex items-center gap-2 h-11 px-2 text-sm whitespace-nowrap border-b-2 bg-transparent cursor-pointer ${filter === f ? "text-ink border-b-accent" : "text-ink-4 border-transparent"}`}
            onClick={() => setFilter(f)}
            type="button"
          >
            {filterLabels[f]}
            <span className="rounded-full bg-paper-2 border border-rule text-ink-4 font-mono text-xs px-1.5 py-0.5">
              {filterCounts[f]}
            </span>
          </button>
        ))}
      </div>

      {/* Table */}
      <div className="px-4 pb-10 pt-5 sm:px-6 lg:px-10 lg:pb-14 lg:pt-6">
        <div className="mb-4 flex flex-wrap items-center gap-2">
          <span className="inline-flex items-center gap-[7px] h-[30px] px-2.5 rounded-full bg-eo-card border border-rule text-ink-3 text-sm">
            <Icon name="Filter" size={12} />
            Server snapshot
            <span className="text-accent font-semibold">
              {filteredServices.length}
            </span>
          </span>
          <div className="hidden flex-1 sm:block" />
          <span className="w-full text-xs text-ink-4 sm:w-auto">
            {filteredServices.length} services · {data.workstreams.length}{" "}
            workstreams
          </span>
        </div>

        <div className="space-y-5 md:hidden">
          {groups.length ? (
            groups.map(({ workstream, workstreamId, services }) => (
              <section key={workstreamId}>
                <div className="mb-2 flex items-center justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-2">
                    <span
                      className={`size-2 shrink-0 rounded-full ${streamClass(workstream?.tone ?? "ink")}`}
                    />
                    <h2 className="truncate text-sm font-semibold text-ink">
                      {workstream?.name ?? "Unassigned"}
                    </h2>
                  </div>
                  <span className="shrink-0 font-mono text-xs text-ink-5">
                    {services.length}
                  </span>
                </div>
                <div className="space-y-2">
                  {services.map((service) => (
                    <MobileServiceCard
                      key={service.id}
                      onOpen={() => setSelectedId(service.id)}
                      service={service}
                    />
                  ))}
                </div>
              </section>
            ))
          ) : (
            <div className="rounded-lg border border-rule bg-eo-card p-4 text-sm text-ink-4">
              No services match this filter.
            </div>
          )}
        </div>

        <div
          data-tour="workstreams"
          className="hidden overflow-hidden rounded-lg border border-rule bg-eo-card md:block"
        >
          <Table className="min-w-[880px]">
            <TableHeader>
              <TableRow className="bg-paper-2 hover:bg-paper-2">
                <TableHead className="text-ink-4 text-xs uppercase tracking-widest font-semibold w-[100px] pl-10">
                  Code
                </TableHead>
                <TableHead className="text-ink-4 text-xs uppercase tracking-widest font-semibold">
                  Service
                </TableHead>
                <TableHead className="text-ink-4 text-xs uppercase tracking-widest font-semibold">
                  Owner
                </TableHead>
                <TableHead className="text-ink-4 text-xs uppercase tracking-widest font-semibold">
                  Provider
                </TableHead>
                <TableHead className="text-ink-4 text-xs uppercase tracking-widest font-semibold w-[140px]">
                  Readiness
                </TableHead>
                <TableHead className="text-ink-4 text-xs uppercase tracking-widest font-semibold text-right">
                  Status
                </TableHead>
                <TableHead className="w-10" />
              </TableRow>
            </TableHeader>
            <TableBody>
              {groups.length ? (
                groups.map(({ workstream, workstreamId, services }) => {
                  const collapsed = collapsedIds.has(workstreamId);
                  const snapshotWorkstream = workstream
                    ? (snapshot?.workstreams.find(
                        (w) => (w.code ?? w.id) === workstream.id,
                      ) ?? null)
                    : null;

                  const placeholderWorkstream: EventorchWorkstream =
                    workstream ?? {
                      id: "__unassigned__",
                      name: "Unassigned",
                      tone: "ink",
                      serviceIds: [],
                      services: services.length,
                      progress: 0,
                      status: "info" as EventorchTone,
                      lead: null,
                    };

                  return (
                    <Fragment key={workstreamId}>
                      <WorkstreamGroupHeader
                        workstream={placeholderWorkstream}
                        visibleCount={services.length}
                        collapsed={collapsed}
                        canEdit={!approved && snapshotWorkstream !== null}
                        onToggle={() => toggleCollapse(workstreamId)}
                        onEdit={() =>
                          snapshotWorkstream &&
                          setEditingWorkstream(snapshotWorkstream)
                        }
                      />
                      {!collapsed &&
                        services.map((service) => (
                          <ServiceTableRow
                            key={service.id}
                            service={service}
                            approved={approved}
                            planId={planId}
                            eventId={eventId}
                            onOpen={() => setSelectedId(service.id)}
                          />
                        ))}
                    </Fragment>
                  );
                })
              ) : (
                <TableRow>
                  <TableCell className="text-ink-4 text-sm" colSpan={7}>
                    <div className="py-4 pl-10">
                      No services match this filter.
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
        teamMembers={teamMembers}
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
          leadTeamMemberId: editingWorkstream?.lead?.id ?? null,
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
        teamMembers={teamMembers}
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
                leadTeamMemberId: values.leadTeamMemberId,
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
              onSuccess: () => setEditingWorkstream(null),
            },
          );
        }}
      />
    </>
  );
}

// ─── Timeline ────────────────────────────────────────────────────────────────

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
    <div className="overflow-x-auto px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pb-14 lg:pt-8">
      <div className="mb-5">
        <div className="text-ink-4 text-xs font-medium tracking-widest uppercase mb-2">
          Service timeline
        </div>
        <h2 className="font-serif text-2xl font-normal tracking-tight text-ink m-0">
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
            <h3 className="font-serif text-base font-medium text-ink m-0 mb-2">
              {emptyTitle}
            </h3>
            <p className="text-ink-4 text-sm leading-snug m-0">{emptyBody}</p>
          </>
        }
      />
    </div>
  );
}

// ─── Page export ─────────────────────────────────────────────────────────────

export function EventorchServicesDashboard() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;

  return (
    <DesignShell active="blueprint">
      {(data) => (
        <div className="animate-[eo-fade-in_180ms_ease-out]">
          <div className="border-b border-rule px-4 pb-5 pt-6 sm:px-6 lg:px-10 lg:pb-6 lg:pt-8">
            <div className="flex justify-between items-end gap-4">
              <div>
                <div className="text-ink-4 text-xs font-medium tracking-widest uppercase mb-2">
                  03 - Operational capabilities
                </div>
                <h1 className="font-serif text-3xl font-normal tracking-tight text-ink mb-1.5 m-0">
                  Services
                </h1>
                <p className="text-ink-4 text-sm max-w-[680px]">
                  Each row is rendered from the service graph nodes returned by
                  the server planning snapshot.
                </p>
              </div>
            </div>
          </div>
          <Tabs defaultValue="services" className="gap-0">
            <TabsList className="h-10.5 w-full justify-start gap-0 rounded-none border-b border-rule bg-transparent px-4 sm:px-6 lg:px-10">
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
