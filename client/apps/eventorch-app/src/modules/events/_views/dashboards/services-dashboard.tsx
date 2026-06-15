"use client";

import { Button } from "@eventorch/ui/components/button";
import { AiGeneratedMarker } from "@eventorch/ui/components/ai-generated-marker";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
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
  useAddCatalogServiceMutation,
  useDeleteServiceMutation,
  useDuplicateServiceMutation,
  useGeneratePlanMutation,
  usePlanningDashboardSnapshotByEvent,
  useRemoveCatalogServiceMutation,
  useRemoveWorkstreamMutation,
  useUpdateServiceRequirementMutation,
  useUpdateWorkstreamMutation,
  useWorkstreamCatalog,
} from "../../hooks/use-corporate-plan";
import { useAssignServiceOwner } from "../../hooks/use-collaboration";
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
import { PlanningInitializationControl } from "./planning-initialization-control";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import { WorkstreamServicesModal } from "./shared/workstream-services-modal";
import { CreateServiceModal } from "./shared/create-service-modal";
import type {
  EventorchData,
  EventorchService,
  EventorchTone,
  EventorchWorkstream,
} from "./shared/design-types";
import { pillClass, readableStatus, streamClass } from "./shared/design-utils";
type ServiceFilter = "all" | "risk" | "warn";

// ─── Service modal ───────────────────────────────────────────────────────────

function MetaRow({
  label,
  children,
}: {
  readonly label: string;
  readonly children: React.ReactNode;
}) {
  return (
    <div className="flex items-start gap-3 py-2.5 border-b border-rule last:border-b-0">
      <span className="text-xs font-semibold uppercase tracking-widest text-ink-5 shrink-0 w-24 leading-tight mt-px">
        {label}
      </span>
      <div className="text-sm text-ink min-w-0 flex-1 leading-snug">
        {children}
      </div>
    </div>
  );
}

function ContentSection({
  title,
  count,
  children,
}: {
  readonly title: string;
  readonly count?: number;
  readonly children: React.ReactNode;
}) {
  return (
    <div>
      <div className="flex items-center gap-3 mb-3">
        <span className="text-xs font-semibold uppercase tracking-widest text-ink-4 shrink-0">
          {title}
        </span>
        <div className="flex-1 h-px bg-rule" />
        {count != null && count > 0 ? (
          <span className="font-mono text-xs text-ink-5 shrink-0">{count}</span>
        ) : null}
      </div>
      {children}
    </div>
  );
}

function readinessProgressClass(tone: EventorchTone): string {
  if (tone === "risk") return "accent-risk";
  if (tone === "warn") return "accent-warn";
  return "accent-ok";
}

function BulletList({
  items,
  emptyText,
}: {
  readonly items: readonly string[];
  readonly emptyText: string;
}) {
  if (!items.length)
    return <p className="text-ink-4 text-sm m-0">{emptyText}</p>;
  return (
    <ul className="grid gap-2 m-0 p-0">
      {items.map((item) => (
        <li
          key={item}
          className="flex items-baseline gap-2.5 text-sm text-ink-3 list-none"
        >
          <span className="w-1 h-1 rounded-full bg-accent shrink-0 relative top-px" />
          {item}
        </li>
      ))}
    </ul>
  );
}

function ServiceModal({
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
  const assignServiceOwner = useAssignServiceOwner(eventId, rawService?.id);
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
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={service ? `${service.code} · ${service.category}` : ""}
      className="max-w-5xl!"
      footer={
        service ? (
          editing ? (
            <div className="flex items-center justify-end gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditing(false)}
                disabled={updateService.isPending || addDependency.isPending}
              >
                Cancel
              </Button>
              <Button
                type="submit"
                form="service-edit-form"
                variant="primary"
                disabled={updateService.isPending || addDependency.isPending}
              >
                {updateService.isPending ? "Saving…" : "Save definition"}
              </Button>
            </div>
          ) : (
            <div className="flex items-center justify-end gap-2">
              {canEdit && rawService ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={() => setEditing(true)}
                >
                  <Icon name="Pencil" size={13} className="mr-1.5" />
                  Edit service
                </Button>
              ) : null}
              {rawService && eventId ? (
                <Button
                  type="button"
                  variant="primary"
                  onClick={() =>
                    router.push(`/events/${eventId}/services/${rawService.id}`)
                  }
                >
                  <Icon name="Briefcase" size={13} className="mr-1.5" />
                  Open workspace
                </Button>
              ) : null}
            </div>
          )
        ) : undefined
      }
    >
      {service ? (
        editing && rawService ? (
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
            hideActions={true}
            formId="service-edit-form"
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
                            values.newDependency.criticality === "CRITICAL",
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
          <div className="flex flex-col">
            {/* ── Service identity strip ────────────────────────────────── */}
            <div className="-mx-5 -mt-4 px-5 py-4 border-b border-rule">
              <div className="flex items-start justify-between gap-6">
                <div className="min-w-0 flex-1">
                  <h2 className="font-serif text-2xl font-normal text-ink leading-tight m-0">
                    {service.name}
                  </h2>
                  {service.scope ? (
                    <p className="text-sm text-ink-4 leading-relaxed mt-1.5 m-0 max-w-lg">
                      {service.scope}
                    </p>
                  ) : null}
                </div>
                <div className="flex flex-col items-end gap-2.5 shrink-0 pt-0.5">
                  <div className="flex items-center gap-1.5 flex-wrap justify-end">
                    <span
                      className={`inline-flex items-center h-5 px-2 rounded-full text-xs font-medium whitespace-nowrap ${pillClass(service.tone)}`}
                    >
                      {service.isAtRisk
                        ? "At risk"
                        : readableStatus(service.tone)}
                    </span>
                    {workstream ? (
                      <span className="inline-flex items-center gap-1.5 h-5 px-2 rounded-full text-xs font-medium whitespace-nowrap bg-paper-2 border border-rule text-ink-3">
                        <span
                          className={`inline-block shrink-0 w-1.5 h-1.5 rounded-full ${streamClass(workstream.tone)}`}
                        />
                        {workstream.name}
                      </span>
                    ) : null}
                  </div>
                  <div className="flex items-center gap-2">
                    <progress
                      aria-label={`${service.name} readiness`}
                      className={`h-1 w-32 overflow-hidden rounded-full ${readinessProgressClass(service.tone)}`}
                      max={100}
                      value={service.readiness}
                    />
                    <span className="font-mono text-xs tabular-nums text-ink-4 w-8 text-right">
                      {service.readiness}%
                    </span>
                  </div>
                </div>
              </div>
            </div>

            {/* ── Body: metadata sidebar | content sections ────────────── */}
            <div className="-mx-5 grid grid-cols-[1fr_2fr]">
              {/* Left: metadata */}
              <div className="border-r border-rule px-5 pt-4 pb-5">
                <div>
                  <MetaRow label="Assigned to">
                    {service.assignedMember ? (
                      <span className="flex items-center gap-1.5">
                        <span className="grid place-items-center w-5 h-5 rounded-full bg-accent-tint border border-rule text-accent-ink text-xs font-semibold shrink-0">
                          {service.assignedMember.initials}
                        </span>
                        <span className="truncate">
                          {service.assignedMember.name}
                        </span>
                      </span>
                    ) : (
                      <span className="text-ink-4">Unassigned</span>
                    )}
                  </MetaRow>
                  <MetaRow label="Owner">
                    {service.owner ? (
                      service.owner
                    ) : (
                      <span className="text-ink-4">—</span>
                    )}
                  </MetaRow>
                  <MetaRow label="Provider">
                    {service.provider ? (
                      service.provider
                    ) : (
                      <span className="text-ink-4">—</span>
                    )}
                  </MetaRow>
                  <MetaRow label="Workstream">
                    {workstream ? (
                      <span className="flex items-center gap-1.5">
                        <span
                          className={`inline-block shrink-0 w-1.5 h-1.5 rounded-full ${streamClass(workstream.tone)}`}
                        />
                        <span className="truncate">{workstream.name}</span>
                      </span>
                    ) : (
                      <span className="text-ink-4">—</span>
                    )}
                  </MetaRow>
                  <MetaRow label="Linked risks">
                    {linkedRisks.length > 0 ? (
                      <span className="text-risk font-medium">
                        {linkedRisks.length} open
                      </span>
                    ) : (
                      <span className="text-ink-4">None open</span>
                    )}
                  </MetaRow>
                </div>
                {canEdit && rawService ? (
                  <div className="mt-4 pt-4 border-t border-rule">
                    <label className="text-xs font-semibold uppercase tracking-widest text-ink-4 block mb-2">
                      Assign to
                    </label>
                    <Select
                      disabled={assignServiceOwner.isPending}
                      value={service.assignedMember?.id ?? "__none__"}
                      onValueChange={(value) =>
                        assignServiceOwner.mutate(
                          value === "__none__" ? null : value,
                        )
                      }
                    >
                      <SelectTrigger className="w-full bg-eo-card border-rule text-ink">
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
                  </div>
                ) : null}
              </div>

              {/* Right: content sections */}
              <div className="px-6 pt-4 pb-5 flex flex-col gap-5">
                <ContentSection
                  title="Requirements"
                  count={service.requirements.length}
                >
                  <BulletList
                    items={service.requirements}
                    emptyText="No requirements recorded for this service yet."
                  />
                </ContentSection>
                <ContentSection
                  title="Deliverables"
                  count={service.deliverables.length}
                >
                  <BulletList
                    items={service.deliverables}
                    emptyText="No deliverables recorded for this service yet."
                  />
                </ContentSection>
                <ContentSection
                  title="Acceptance criteria"
                  count={service.acceptanceCriteria.length}
                >
                  <BulletList
                    items={service.acceptanceCriteria}
                    emptyText="No acceptance criteria defined for this service yet."
                  />
                </ContentSection>
                <ContentSection
                  title="Constraints"
                  count={service.constraints.length}
                >
                  {service.constraints.length ? (
                    <ul className="grid gap-2.5 m-0 p-0">
                      {service.constraints.map((item, index) => (
                        <li
                          key={index}
                          className="flex flex-col gap-0.5 list-none"
                        >
                          <span className="text-sm text-ink-3 leading-snug">
                            {item.description}
                          </span>
                          {(item.type ?? item.severity) ? (
                            <span className="text-xs text-ink-5">
                              {[item.type, item.severity]
                                .filter(Boolean)
                                .join(" · ")}
                            </span>
                          ) : null}
                        </li>
                      ))}
                    </ul>
                  ) : (
                    <p className="text-ink-4 text-sm m-0">
                      No constraints defined for this service yet.
                    </p>
                  )}
                </ContentSection>
                <ContentSection
                  title="Dependencies"
                  count={service.dependencies.length}
                >
                  <BulletList
                    items={service.dependencies}
                    emptyText="No service dependencies recorded."
                  />
                </ContentSection>
              </div>
            </div>
          </div>
        )
      ) : null}
    </AppDialog>
  );
}

// ─── Grouped table components ────────────────────────────────────────────────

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
      <TableCell className="text-right">
        <span
          className={`inline-flex items-center gap-1.5 h-5 px-2 rounded-full text-xs font-medium whitespace-nowrap ${pillClass(service.tone)}`}
        >
          {service.isAtRisk ? "At risk" : readableStatus(service.tone)}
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
  const [serviceCatalogWorkstream, setServiceCatalogWorkstream] =
    useState<EventorchWorkstream | null>(null);
  const [createServiceWorkstream, setCreateServiceWorkstream] =
    useState<EventorchWorkstream | null>(null);
  const [createServiceModalOpen, setCreateServiceModalOpen] = useState(false);
  const [togglingServiceSlug, setTogglingServiceSlug] = useState<string | null>(
    null,
  );

  const updateWorkstream = useUpdateWorkstreamMutation(eventId, planId);
  const removeWorkstream = useRemoveWorkstreamMutation(eventId, planId);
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

  function toggleCatalogService(serviceSlug: string, currentlyActive: boolean) {
    setTogglingServiceSlug(serviceSlug);
    const mutation = currentlyActive ? removeCatalogService : addCatalogService;
    mutation.mutate(serviceSlug, {
      onSettled: () => setTogglingServiceSlug(null),
    });
  }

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
          <span className="inline-flex items-center gap-2 h-7 px-2.5 rounded-full bg-eo-card border border-rule text-ink-3 text-sm">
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
          <Table className="min-w-full">
            <TableHeader>
              <TableRow className="bg-paper-2 hover:bg-paper-2">
                <TableHead className="text-ink-4 text-xs uppercase tracking-widest font-semibold w-24 pl-10">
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
                <TableHead className="text-ink-4 text-xs uppercase tracking-widest font-semibold w-32">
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

      <ServiceModal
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

export function EventorchServicesDashboard({
  section = "plan",
}: {
  readonly section?: "plan" | "delivery";
}) {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;
  const generatePlanning = useGeneratePlanMutation(eventId);
  const [generationError, setGenerationError] = useState<string | null>(null);

  return (
    <DesignShell active={section}>
      {(data) => (
        <div className="animate-in fade-in duration-200">
          <div className="border-b border-rule px-4 pb-5 pt-6 sm:px-6 lg:px-10 lg:pb-6 lg:pt-8">
            <div className="flex items-end justify-between gap-4">
              <div>
                <AiGeneratedMarker
                  className="mb-2"
                  label="Operational capabilities"
                />
                <h1 className="font-serif text-3xl font-normal tracking-tight text-ink mb-1.5 m-0">
                  Services
                </h1>
                <p className="text-ink-4 text-sm max-w-2xl">
                  Each row is rendered from the service graph nodes returned by
                  the server planning snapshot.
                </p>
              </div>
              {planId ? (
                <PlanningInitializationControl
                  alwaysAvailable
                  understandingGenerated
                  bigIdeaGenerated
                  hasWorkspace={data.workstreams.length > 0}
                  initializing={generatePlanning.isPending}
                  label="Generate workstream and services"
                  onInitialize={() => {
                    setGenerationError(null);
                    generatePlanning.mutate(planId, {
                      onError: (error) =>
                        setGenerationError(
                          getApiErrorMessage(
                            error,
                            "Unable to generate workstreams and services.",
                          ),
                        ),
                    });
                  }}
                />
              ) : null}
            </div>
            {generationError ? (
              <p className="mt-3 text-sm text-danger">{generationError}</p>
            ) : null}
          </div>
          <ServiceRows data={data} />
        </div>
      )}
    </DesignShell>
  );
}
