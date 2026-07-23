"use client";

import { Button } from "@eventorch/ui/components/button";
import { AiGeneratedMarker } from "@eventorch/ui/components/ai-generated-marker";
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
import { Fragment, useEffect, useMemo, useState } from "react";
import {
  useAddCatalogServiceMutation,
  useAddCatalogWorkstreamMutation,
  useCoordinationProposalStatus,
  useCreateWorkstreamMutation,
  useDeleteServiceMutation,
  useDuplicateServiceMutation,
  useGeneratePlanMutation,
  usePlanningDashboardSnapshotByEvent,
  useRemoveCatalogServiceMutation,
  useRemoveWorkstreamMutation,
  useUpdateWorkstreamMutation,
  useWorkstreamCatalog,
  useWorkstreamCatalogList,
} from "../../hooks/use-corporate-plan";
import { useEventTeamMembers } from "../../hooks/use-planner-event";
import { useConceptApprovalStatus } from "../../hooks/use-approvals";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@eventorch/ui/components/dropdown-menu";
import type { PlanningWorkstreamNode } from "../../types/corporate-planning";
import { EditWorkstreamDialog } from "../dashboards/shared/edit-workstream-dialog";
import { DesignShell } from "../dashboards/shared/design-shell";
import { PlanningInitializationControl } from "../dashboards/planning-initialization-control";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import { WorkstreamServicesModal } from "../dashboards/shared/workstream-services-modal";
import { CreateServiceModal } from "../dashboards/shared/create-service-modal";
import { CreateWorkstreamDialog } from "../dashboards/shared/create-workstream-dialog";
import { AddWorkstreamFromCatalogDialog } from "../dashboards/shared/add-workstream-from-catalog-dialog";
import type {
  EventorchData,
  EventorchService,
  EventorchTone,
  EventorchWorkstream,
} from "../dashboards/shared/design-types";
import {
  pillClass,
  readableStatus,
  streamClass,
} from "../dashboards/shared/design-utils";
type ServiceFilter = "all" | "risk" | "warn";

function readinessProgressClass(tone: EventorchTone): string {
  if (tone === "risk") return "accent-risk";
  if (tone === "warn") return "accent-warn";
  return "accent-ok";
}

// ─── Grouped table components ────────────────────────────────────────────────

/** Renders the expandable workstream row that groups service rows in the desktop table. */
function WorkstreamGroupHeader({
  workstream,
  visibleCount,
  collapsed,
  canEdit,
  canAddServices,
  onToggle,
  onEdit,
  onAddServices,
}: {
  readonly workstream: EventorchWorkstream;
  readonly visibleCount: number;
  readonly collapsed: boolean;
  readonly canEdit: boolean;
  readonly canAddServices: boolean;
  readonly onToggle: () => void;
  readonly onEdit: () => void;
  readonly onAddServices: () => void;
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
              className={`text-ink-4 transition-transform duration-150 shrink-0 ${collapsed ? "" : "rotate-90"}`}
            />
            <span
              className={`inline-block w-2 h-2 rounded-full shrink-0 ${streamClass(workstream.tone)}`}
            />
            <span className="text-sm font-semibold text-ink truncate">
              {workstream.name}
            </span>
            <span className="text-xs text-ink-5 font-mono shrink-0">
              {visibleCount} service{visibleCount !== 1 ? "s" : ""}
            </span>
          </div>

          {/* Right: lead + workstream actions */}
          <div className="flex items-center gap-3 shrink-0">
            {workstream.lead && (
              <span className="flex items-center gap-1.5 text-xs text-ink-4">
                <span className="grid place-items-center w-5 h-5 rounded-full bg-accent-tint border border-rule text-accent-ink text-xs font-semibold shrink-0">
                  {workstream.lead.initials}
                </span>
                <span className="text-ink-3">{workstream.lead.name}</span>
              </span>
            )}
            {canAddServices ? (
              <Button
                aria-label={`Add services to ${workstream.name}`}
                size="sm"
                type="button"
                variant="outline"
                onClick={(event) => {
                  event.stopPropagation();
                  onAddServices();
                }}
              >
                <Icon name="Plus" size={12} />
                Add service
              </Button>
            ) : null}
            {canEdit && (
              <button
                type="button"
                aria-label="Edit workstream"
                className="grid place-items-center w-6 h-6 rounded text-ink-4 hover:text-ink hover:bg-eo-card transition-colors duration-150"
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

/**
 * Renders a desktop service row. Descriptions wrap inside the service column so
 * long UOB-derived scope remains visible without forcing horizontal scrolling.
 */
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
      className="cursor-pointer transition-colors duration-150 hover:bg-paper"
      onClick={onOpen}
    >
      <TableCell className="align-top text-ink-5 font-mono text-xs tracking-widest pl-10">
        {service.code}
      </TableCell>
      <TableCell className="align-top">
        <div className="text-sm font-semibold text-ink">{service.name}</div>
        <span className="mt-1 block whitespace-normal break-words text-xs font-normal leading-relaxed text-ink-4">
          {service.scope}
        </span>
      </TableCell>
      <TableCell className="align-top text-sm">
        <div className="flex items-center gap-2 min-w-0">
          <span className="grid place-items-center w-6 h-6 rounded-full bg-accent-tint border border-rule text-accent-ink text-xs font-semibold shrink-0">
            {service.assignedMember?.initials ?? service.ownerInitials}
          </span>
          <span className="min-w-0 truncate">
            {service.assignedMember?.name ?? service.owner}
          </span>
        </div>
      </TableCell>
      <TableCell className="align-top text-sm text-ink-3">
        <span className="block truncate">{service.provider}</span>
      </TableCell>
      <TableCell className="align-top">
        <div className="grid grid-cols-6 items-center gap-2">
          <progress
            aria-label={`${service.name} readiness`}
            className={`col-span-5 h-1 w-full overflow-hidden rounded-full ${readinessProgressClass(service.tone)}`}
            max={100}
            value={service.readiness}
          />
          <span className="font-mono tabular-nums text-xs text-ink-3">
            {service.readiness}
          </span>
        </div>
      </TableCell>
      <TableCell className="align-top text-right">
        <span
          className={`inline-flex items-center gap-1.5 h-5 px-2 rounded-full text-xs font-medium whitespace-nowrap ${pillClass(service.tone)}`}
        >
          {service.isAtRisk ? "At risk" : readableStatus(service.tone)}
        </span>
      </TableCell>
      <TableCell
        className="align-top text-right pr-4"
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
            <DropdownMenuItem onClick={onOpen}>Open workspace</DropdownMenuItem>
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
          <div className="font-mono text-xs uppercase tracking-widest text-ink-5">
            {service.code}
          </div>
          <h3 className="mt-1 text-sm font-semibold leading-snug text-ink">
            {service.name}
          </h3>
        </div>
        <span
          className={`inline-flex h-6 shrink-0 items-center rounded-full px-2 text-xs font-medium ${pillClass(service.tone)}`}
        >
          {service.isAtRisk ? "At risk" : readableStatus(service.tone)}
        </span>
      </div>

      <p className="mt-2 line-clamp-2 text-xs leading-relaxed text-ink-4">
        {service.scope}
      </p>

      <div className="mt-4 grid grid-cols-2 gap-3 border-t border-rule pt-3 text-xs">
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-wider text-ink-5">
            Owner
          </div>
          <div className="mt-1 truncate text-ink-3">
            {service.assignedMember?.name ?? service.owner}
          </div>
        </div>
        <div className="min-w-0">
          <div className="text-xs uppercase tracking-wider text-ink-5">
            Provider
          </div>
          <div className="mt-1 truncate text-ink-3">
            {service.provider || "Unassigned"}
          </div>
        </div>
      </div>

      <div className="mt-3 flex items-center gap-3">
        <progress
          aria-label={`${service.name} readiness`}
          className={`h-1.5 flex-1 overflow-hidden rounded-full ${readinessProgressClass(service.tone)}`}
          max={100}
          value={service.readiness}
        />
        <span className="font-mono text-xs tabular-nums text-ink-3">
          {service.readiness}%
        </span>
      </div>
    </button>
  );
}

// ─── Service rows (grouped) ───────────────────────────────────────────────────

/** Owns filtering, grouping, and edit modals for the Coordination services list. */
function ServiceRows({ data }: { readonly data: EventorchData }) {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshot = usePlanningDashboardSnapshotByEvent(eventId).data;
  const planId = snapshot?.overview.planId;
  const approved = snapshot?.overview.status === "PLANNING_APPROVED";

  const router = useRouter();
  const searchParams = useSearchParams();
  const [filter, setFilter] = useState<ServiceFilter>("all");
  const [collapsedIds, setCollapsedIds] = useState<ReadonlySet<string>>(
    () => new Set(),
  );
  const [editingWorkstream, setEditingWorkstream] =
    useState<PlanningWorkstreamNode | null>(null);
  const [createWorkstreamOpen, setCreateWorkstreamOpen] = useState(false);
  const [catalogWorkstreamsOpen, setCatalogWorkstreamsOpen] = useState(false);
  const [addingCatalogWorkstreamSlug, setAddingCatalogWorkstreamSlug] =
    useState<string | null>(null);
  const [serviceCatalogWorkstream, setServiceCatalogWorkstream] =
    useState<EventorchWorkstream | null>(null);
  const [createServiceWorkstream, setCreateServiceWorkstream] =
    useState<EventorchWorkstream | null>(null);
  const [createServiceModalOpen, setCreateServiceModalOpen] = useState(false);
  const [togglingServiceSlug, setTogglingServiceSlug] = useState<string | null>(
    null,
  );

  const updateWorkstream = useUpdateWorkstreamMutation(eventId, planId);
  const createWorkstream = useCreateWorkstreamMutation(eventId, planId);
  const addCatalogWorkstream = useAddCatalogWorkstreamMutation(eventId, planId);
  const removeWorkstream = useRemoveWorkstreamMutation(eventId, planId);
  const catalogWorkstreamsQuery = useWorkstreamCatalogList(
    catalogWorkstreamsOpen ? planId : undefined,
  );
  const catalogQuery = useWorkstreamCatalog(
    serviceCatalogWorkstream ? planId : undefined,
    serviceCatalogWorkstream?.id,
  );
  const addCatalogService = useAddCatalogServiceMutation(
    planId,
    serviceCatalogWorkstream?.id,
    eventId,
  );
  const removeCatalogService = useRemoveCatalogServiceMutation(
    planId,
    serviceCatalogWorkstream?.id,
    eventId,
  );
  const { data: teamMembers = [] } = useEventTeamMembers(eventId ?? "");

  const openService = (serviceId: string) => {
    if (!eventId) return;
    router.push(`/events/${eventId}/services/${serviceId}`);
  };

  // Legacy deep links (?service=<id>) resolve to the single service surface.
  const deepLinkedServiceId = searchParams.get("service");
  useEffect(() => {
    if (!deepLinkedServiceId || !eventId) return;
    router.replace(`/events/${eventId}/services/${deepLinkedServiceId}`);
  }, [deepLinkedServiceId, eventId, router]);

  const filteredServices = useMemo<readonly EventorchService[]>(() => {
    if (filter === "all") return data.services;
    return data.services.filter((s) => s.tone === filter);
  }, [data.services, filter]);

  // Group filtered services under their workstream, preserving workstream order.
  // Empty workstreams stay visible on "All" so planners can add the first
  // service to a lane the generator missed, but risk/warn filters only show
  // groups that contain matching services.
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
      const services = byWorkstream.get(ws.id) ?? [];
      if (filter === "all" || services.length > 0) {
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
  }, [filteredServices, data.workstreams, filter]);

  const visibleWorkstreamCount = useMemo(
    () => groups.filter((group) => group.workstream !== null).length,
    [groups],
  );

  function toggleCatalogService(serviceSlug: string, currentlyActive: boolean) {
    setTogglingServiceSlug(serviceSlug);
    const mutation = currentlyActive ? removeCatalogService : addCatalogService;
    mutation.mutate(serviceSlug, {
      onSettled: () => setTogglingServiceSlug(null),
    });
  }

  /** Adds a catalog workstream and keeps the picker open for additional lanes. */
  function addWorkstreamFromCatalog(workstreamSlug: string) {
    setAddingCatalogWorkstreamSlug(workstreamSlug);
    addCatalogWorkstream.mutate(workstreamSlug, {
      onSettled: () => setAddingCatalogWorkstreamSlug(null),
    });
  }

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
          <span className="inline-flex items-center gap-2 h-7 px-2.5 rounded-full bg-eo-card border border-rule text-ink-3 text-sm">
            <Icon name="Filter" size={12} />
            Server snapshot
            <span className="text-accent font-semibold">
              {filteredServices.length}
            </span>
          </span>
          <div className="hidden flex-1 sm:block" />
          <span className="w-full text-xs text-ink-4 sm:w-auto">
            {filteredServices.length} services · {visibleWorkstreamCount}{" "}
            workstreams
          </span>
          {!approved && planId ? (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  aria-label="Workstream actions"
                >
                  <Icon name="MoreHorizontal" className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end">
                <DropdownMenuItem
                  onClick={() => setCatalogWorkstreamsOpen(true)}
                >
                  <Icon name="ClipboardList" className="size-3" />
                  Add service workstream from catalog
                </DropdownMenuItem>
                <DropdownMenuItem
                  onClick={() => setCreateWorkstreamOpen(true)}
                >
                  <Icon name="Plus" className="size-3" />
                  New service workstream
                </DropdownMenuItem>
              </DropdownMenuContent>
            </DropdownMenu>
          ) : null}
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
                {workstream && !approved ? (
                  <Button
                    className="mb-2"
                    onClick={() => setServiceCatalogWorkstream(workstream)}
                    size="sm"
                    type="button"
                    variant="outline"
                  >
                    <Icon name="Plus" className="mr-1 size-3" />
                    Add service
                  </Button>
                ) : null}
                <div className="space-y-2">
                  {services.map((service) => (
                    <MobileServiceCard
                      key={service.id}
                      onOpen={() => openService(service.id)}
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
          <Table className="w-full table-fixed">
            <TableHeader>
              <TableRow className="bg-paper-2 hover:bg-paper-2">
                <TableHead className="text-ink-4 text-xs uppercase tracking-widest font-semibold w-24 pl-10">
                  Code
                </TableHead>
                <TableHead className="w-1/2 text-ink-4 text-xs uppercase tracking-widest font-semibold">
                  Service
                </TableHead>
                <TableHead className="w-40 text-ink-4 text-xs uppercase tracking-widest font-semibold">
                  Owner
                </TableHead>
                <TableHead className="w-32 text-ink-4 text-xs uppercase tracking-widest font-semibold">
                  Provider
                </TableHead>
                <TableHead className="text-ink-4 text-xs uppercase tracking-widest font-semibold w-32">
                  Readiness
                </TableHead>
                <TableHead className="w-28 text-ink-4 text-xs uppercase tracking-widest font-semibold text-right">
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
                        canAddServices={
                          !approved && snapshotWorkstream !== null
                        }
                        onToggle={() => toggleCollapse(workstreamId)}
                        onEdit={() =>
                          snapshotWorkstream &&
                          setEditingWorkstream(snapshotWorkstream)
                        }
                        onAddServices={() =>
                          workstream && setServiceCatalogWorkstream(workstream)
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
                            onOpen={() => openService(service.id)}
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
      <CreateWorkstreamDialog
        open={createWorkstreamOpen}
        onOpenChange={setCreateWorkstreamOpen}
        teamMembers={teamMembers}
        saving={createWorkstream.isPending}
        onCreate={(values) => {
          if (!planId) return;
          createWorkstream.mutate(
            {
              name: values.name.trim(),
              description: values.description.trim() || null,
              ownerRole: values.ownerRole.trim() || null,
              priority: values.priority,
              leadTeamMemberId: values.leadTeamMemberId,
            },
            { onSuccess: () => setCreateWorkstreamOpen(false) },
          );
        }}
      />
      <AddWorkstreamFromCatalogDialog
        open={catalogWorkstreamsOpen}
        onOpenChange={setCatalogWorkstreamsOpen}
        workstreams={catalogWorkstreamsQuery.data?.workstreams ?? []}
        isLoading={catalogWorkstreamsQuery.isLoading}
        addingSlug={addingCatalogWorkstreamSlug}
        onAdd={addWorkstreamFromCatalog}
      />
      <WorkstreamServicesModal
        open={serviceCatalogWorkstream !== null}
        onOpenChange={(open) => {
          if (!open) setServiceCatalogWorkstream(null);
        }}
        workstreamName={serviceCatalogWorkstream?.name ?? ""}
        services={catalogQuery.data?.services ?? []}
        isLoading={catalogQuery.isLoading}
        togglingSlug={togglingServiceSlug}
        onToggle={toggleCatalogService}
        onCreateService={() => {
          setCreateServiceWorkstream(serviceCatalogWorkstream);
          setCreateServiceModalOpen(true);
        }}
      />
      <CreateServiceModal
        open={createServiceModalOpen}
        onOpenChange={(open) => {
          setCreateServiceModalOpen(open);
          if (!open) setCreateServiceWorkstream(null);
        }}
        planId={planId}
        eventId={eventId ?? ""}
        defaultWorkstreamId={createServiceWorkstream?.id ?? null}
        workstreams={data.workstreams.map((workstream) => ({
          id: workstream.id,
          label: workstream.name,
        }))}
      />
    </>
  );
}

// ─── Page export ─────────────────────────────────────────────────────────────

export function ServicesView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;
  const proposalStatus = useCoordinationProposalStatus(planId);
  const generatePlanning = useGeneratePlanMutation(eventId);
  const conceptApproval = useConceptApprovalStatus(eventId);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const proposalState = proposalStatus.data?.state;

  // The Services page is the first Coordination surface, so its primary action
  // stays one-click: the backend still keeps proposal metadata internally, but
  // planners should not have to run proposal and commit as separate chores here.
  function runCoordinationHandoff() {
    if (!planId) return;
    setGenerationError(null);
    generatePlanning.mutate(planId, {
      onError: (error) =>
        setGenerationError(
          getApiErrorMessage(
            error,
            "Unable to update workstreams and services from the approved Concept.",
          ),
        ),
    });
  }

  return (
    <DesignShell active="coordination">
      {(data) => (
        <div className="animate-in fade-in duration-200">
          <div className="border-b border-rule px-4 pb-5 pt-6 sm:px-6 lg:px-10 lg:pb-6 lg:pt-8">
            <div className="flex items-end justify-between gap-4">
              <div>
                <AiGeneratedMarker
                  className="mb-2"
                  label="External provider services"
                />
                <h1 className="font-serif text-3xl font-normal tracking-tight text-ink mb-1.5 m-0">
                  Services
                </h1>
                <p className="text-ink-4 text-sm max-w-2xl">
                  Coordinate event capabilities delivered by venues, vendors,
                  agencies, and specialist providers.
                </p>
              </div>
              {planId ? (
                <PlanningInitializationControl
                  conceptApproved={conceptApproval.approved}
                  hasWorkspace={data.workstreams.length > 0}
                  initializing={generatePlanning.isPending}
                  proposalState={proposalState}
                  onInitialize={runCoordinationHandoff}
                />
              ) : null}
            </div>
            {generationError ? (
              <p className="mt-3 text-sm text-danger">{generationError}</p>
            ) : proposalStatus.data?.message && planId ? (
              <p className="mt-3 text-sm text-ink-4">
                {proposalStatus.data.message}
              </p>
            ) : !conceptApproval.approved && planId ? (
              <p className="mt-3 text-sm text-ink-4">
                The client needs to approve the event concept before the
                external services plan can be generated.
              </p>
            ) : null}
          </div>
          <ServiceRows data={data} />
        </div>
      )}
    </DesignShell>
  );
}
