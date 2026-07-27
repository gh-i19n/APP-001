"use client";

import { Button } from "@eventorch/ui/components/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import {
  Tabs,
  TabsContent,
  TabsList,
  TabsTrigger,
} from "@eventorch/ui/components/tabs";
import { Gantt } from "@eventorch/ui/lib/gantt";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useParams, useRouter, useSearchParams } from "next/navigation";
import { useState } from "react";
import { getApiErrorMessage } from "@/lib/tools/api-error-message";
import {
  useAddCatalogWorkstreamMutation,
  useCoordinationProposalStatus,
  useCreateWorkstreamMutation,
  useCreateWorkstreamResponsibilityMutation,
  useGeneratePlanMutation,
  usePlanningDashboardSnapshotByEvent,
  useRemoveWorkstreamResponsibilityMutation,
  useRemoveWorkstreamMutation,
  useUpdateWorkstreamResponsibilityMutation,
  useUpdateWorkstreamMutation,
  useWorkstreamCatalogList,
} from "../../hooks/use-corporate-plan";
import { useConceptApprovalStatus } from "../../hooks/use-approvals";
import { useEventTeamMembers } from "../../hooks/use-planner-event";
import type { PlanningWorkstreamNode } from "../../types/corporate-planning";
import { AddWorkstreamFromCatalogDialog } from "../dashboards/shared/add-workstream-from-catalog-dialog";
import { CreateWorkstreamDialog } from "../dashboards/shared/create-workstream-dialog";
import { DesignShell } from "../dashboards/shared/design-shell";
import type {
  EventorchResponsibility,
  EventorchWorkstream,
} from "../dashboards/shared/design-types";
import { EditWorkstreamDialog } from "../dashboards/shared/edit-workstream-dialog";
import { PlanningInitializationControl } from "../dashboards/planning-initialization-control";
import { PlanningGraph } from "../planning/planning-graph";
import { CoordinationEntryPrompt } from "./coordination-entry-prompt";
import { ResponsibilityDialog } from "./responsibility-dialog";
import { ScheduleEmptyState, ScheduleItemCard } from "./schedule-item-cards";
import { WorkstreamResponsibilityBoard } from "./workstream-responsibility-board";

type MasterPlanViewId = "workstreams" | "timeline" | "dependencies";

/** Resolves a supported Master Plan tab, defaulting to the delivery model. */
function resolveInitialView(value: string | null): MasterPlanViewId {
  if (value === "timeline" || value === "dependencies") return value;
  return "workstreams";
}

/**
 * Master Plan is the event-level source of truth for accountable workstreams,
 * internal responsibilities, timing, and dependencies.
 */
export function MasterPlanView() {
  const router = useRouter();
  const params = useParams<{ readonly eventId?: string }>();
  const searchParams = useSearchParams();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const initialView = resolveInitialView(searchParams.get("view"));
  const snapshot = usePlanningDashboardSnapshotByEvent(eventId).data;
  const planId = snapshot?.overview.planId;
  const approved = snapshot?.overview.status === "PLANNING_APPROVED";
  const proposalStatus = useCoordinationProposalStatus(planId);
  const generatePlanning = useGeneratePlanMutation(eventId);
  const conceptApproval = useConceptApprovalStatus(eventId);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const { data: teamMembers = [] } = useEventTeamMembers(eventId ?? "");
  const createWorkstream = useCreateWorkstreamMutation(eventId, planId);
  const [createWorkstreamOpen, setCreateWorkstreamOpen] = useState(false);
  const [catalogWorkstreamsOpen, setCatalogWorkstreamsOpen] = useState(false);
  const [addingCatalogWorkstreamSlug, setAddingCatalogWorkstreamSlug] =
    useState<string | null>(null);
  const [editingWorkstream, setEditingWorkstream] =
    useState<PlanningWorkstreamNode | null>(null);
  const updateWorkstream = useUpdateWorkstreamMutation(eventId, planId);
  const removeWorkstream = useRemoveWorkstreamMutation(eventId, planId);
  const addCatalogWorkstream = useAddCatalogWorkstreamMutation(eventId, planId);
  const catalogWorkstreamsQuery = useWorkstreamCatalogList(
    catalogWorkstreamsOpen ? planId : undefined,
  );
  const [responsibilityTarget, setResponsibilityTarget] = useState<{
    readonly workstream: EventorchWorkstream;
    readonly responsibility: EventorchResponsibility | null;
  } | null>(null);
  const responsibilityWorkstreamId = responsibilityTarget?.workstream.recordId;
  const createResponsibility = useCreateWorkstreamResponsibilityMutation(
    eventId,
    planId,
    responsibilityWorkstreamId,
  );
  const updateResponsibility = useUpdateWorkstreamResponsibilityMutation(
    eventId,
    planId,
    responsibilityWorkstreamId,
  );
  const removeResponsibility = useRemoveWorkstreamResponsibilityMutation(
    eventId,
    planId,
    responsibilityWorkstreamId,
  );

  // The Coordination entry prompt. Shown once per visit when the plan has no
  // lanes at all, and dismissible — it is a signpost, not a gate. Tracked
  // separately from "has lanes" so dismissing it does not re-open on re-render.
  const [entryPromptDismissed, setEntryPromptDismissed] = useState(false);
  const workstreamsGenerated =
    proposalStatus.data?.workstreamsGenerated ?? true;
  const budgetChanged =
    proposalStatus.data?.budgetChangedSinceGeneration ?? false;

  /** Generates or refreshes the shared Coordination model from approved Concept. */
  function runCoordinationHandoff() {
    if (!planId) return;
    setGenerationError(null);
    generatePlanning.mutate(planId, {
      onError: (error) =>
        setGenerationError(
          getApiErrorMessage(
            error,
            "Unable to update the Master Plan from the approved Concept.",
          ),
        ),
    });
  }

  return (
    <DesignShell active="coordination">
      {(data) => (
        <>
          <section className="max-w-7xl mx-auto px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pb-14">
            <div className="mb-6">
              <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-widest text-accent">
                    Coordination
                  </p>
                  <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
                    Master Plan
                  </h1>
                  <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-4">
                    Accountable delivery lanes from the approved Concept.
                    Internal responsibilities stay with the event team;
                    external services are coordinated separately with
                    providers.
                  </p>
                </div>
                {planId ? (
                  <div className="shrink-0">
                    <PlanningInitializationControl
                      conceptApproved={conceptApproval.approved}
                      hasWorkspace={data.workstreams.length > 0}
                      initializing={generatePlanning.isPending}
                      proposalState={proposalStatus.data?.state}
                      onInitialize={runCoordinationHandoff}
                    />
                  </div>
                ) : null}
              </div>
              {/* The budget moved after these lanes were generated from it.
                  Generation reads the budget lines to decide which services
                  exist, so the committed plan was built from figures that no
                  longer hold — this is the CTA that reconciles them. */}
              {budgetChanged && workstreamsGenerated && planId ? (
                <div className="mt-3 flex flex-wrap items-center gap-3 rounded-lg border border-warning bg-warning-50 px-3 py-2.5">
                  <Icon
                    className="shrink-0 text-warning"
                    name="AlertTriangle"
                    size={14}
                  />
                  <p className="flex-1 text-xs text-ink-4">
                    The budget has changed since these workstreams were
                    generated. Update them so the services match what the money
                    now says.
                  </p>
                  <Button
                    disabled={generatePlanning.isPending}
                    size="sm"
                    variant="outline"
                    onClick={runCoordinationHandoff}
                  >
                    {generatePlanning.isPending
                      ? "Updating…"
                      : "Update from budget"}
                  </Button>
                </div>
              ) : null}
              {generationError ? (
                <p className="mt-3 text-sm text-danger">{generationError}</p>
              ) : proposalStatus.data?.message && planId ? (
                <p className="mt-3 text-sm text-ink-4">
                  {proposalStatus.data.message}
                </p>
              ) : !conceptApproval.approved && planId ? (
                <p className="mt-3 text-sm text-ink-4">
                  The client needs to approve the event concept before the
                  Master Plan can be generated.
                </p>
              ) : null}
            </div>

            <Tabs defaultValue={initialView}>
              <TabsList>
                <TabsTrigger value="workstreams">Workstreams</TabsTrigger>
                <TabsTrigger value="timeline">Timeline</TabsTrigger>
                <TabsTrigger value="dependencies">Dependencies</TabsTrigger>
              </TabsList>

              <TabsContent value="workstreams">
                <WorkstreamResponsibilityBoard
                  workstreams={data.workstreams}
                  servicesHref={
                    eventId
                      ? `/events/${eventId}/coordination/services`
                      : undefined
                  }
                  canCreate={Boolean(planId) && !approved}
                  onCreate={() => setCreateWorkstreamOpen(true)}
                  onAddFromCatalog={() => setCatalogWorkstreamsOpen(true)}
                  onEditWorkstream={(workstream) =>
                    setEditingWorkstream(
                      snapshot?.workstreams.find(
                        (candidate) => candidate.id === workstream.recordId,
                      ) ?? null,
                    )
                  }
                  onCreateResponsibility={(workstream) =>
                    setResponsibilityTarget({
                      workstream,
                      responsibility: null,
                    })
                  }
                  onEditResponsibility={(workstream, responsibility) =>
                    setResponsibilityTarget({ workstream, responsibility })
                  }
                />
              </TabsContent>

              <TabsContent value="timeline">
                <div className="mt-4 space-y-3 sm:hidden">
                  {(data.schedule?.items ?? []).length > 0 ? (
                    data.schedule?.items.map((item) => (
                      <ScheduleItemCard
                        eventId={eventId}
                        item={item}
                        key={item.id}
                      />
                    ))
                  ) : (
                    <ScheduleEmptyState
                      eventId={eventId}
                      hasEventDates={data.event.dates !== null}
                    />
                  )}
                </div>

                <Card className="mt-4 hidden border border-rule bg-eo-card py-0 sm:flex">
                  <CardContent className="p-0">
                    <Gantt
                      emptyState={
                        <ScheduleEmptyState
                          eventId={eventId}
                          hasEventDates={data.event.dates !== null}
                        />
                      }
                      granularity="week"
                      items={data.schedule?.items ?? []}
                      lanes={data.schedule?.lanes ?? []}
                      nowMarker={data.schedule?.nowMarker}
                      onItemClick={(item) => {
                        if (eventId) {
                          router.push(`/events/${eventId}/services/${item.id}`);
                        }
                      }}
                      range={
                        data.schedule?.range ?? {
                          start: new Date(),
                          end: new Date(),
                        }
                      }
                    />
                  </CardContent>
                </Card>
              </TabsContent>

              <TabsContent value="dependencies">
                <div className="mt-4 flex flex-col gap-4">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <p className="m-0 max-w-2xl text-sm text-ink-4">
                      {data.dependencyEdges.length} dependency relationships
                      across {data.services.length} services, grouped by
                      workstream lane. Arrows point from a prerequisite to the
                      service that depends on it.
                    </p>
                    {eventId ? (
                      <Link
                        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-md border border-rule-2 bg-eo-card px-3 text-xs font-medium text-ink transition-colors hover:border-ink-5 hover:bg-paper-2 sm:h-6 sm:w-auto sm:px-2.5"
                        href={`/events/${eventId}/coordination/master-plan/fullscreen`}
                      >
                        <Icon name="Diagram" size={12} />
                        Open full screen
                      </Link>
                    ) : null}
                  </div>
                  <div className="h-screen min-h-96 overflow-hidden rounded-lg border border-rule bg-eo-card">
                    {eventId ? (
                      <PlanningGraph
                        eventId={eventId}
                        arrangement="critical-path"
                        orientation="TB"
                        overlays={["risks", "blockers"]}
                      />
                    ) : null}
                  </div>
                </div>
              </TabsContent>
            </Tabs>
          </section>

          <CreateWorkstreamDialog
            open={createWorkstreamOpen}
            onOpenChange={setCreateWorkstreamOpen}
            teamMembers={teamMembers}
            saving={createWorkstream.isPending}
            onCreate={(values) => {
              createWorkstream.mutate(values, {
                onSuccess: () => setCreateWorkstreamOpen(false),
              });
            }}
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
                    (service) =>
                      service.workstreamId ===
                      (editingWorkstream.code ?? editingWorkstream.id),
                  ).length
                : 0
            }
            responsibilityCount={
              editingWorkstream?.responsibilities?.length ?? 0
            }
            otherWorkstreams={(snapshot?.workstreams ?? [])
              .filter((workstream) => workstream.id !== editingWorkstream?.id)
              .map((workstream) => ({
                id: workstream.id,
                name: workstream.name,
              }))}
            teamMembers={teamMembers}
            saving={updateWorkstream.isPending}
            removing={removeWorkstream.isPending}
            onSave={(values) => {
              if (!editingWorkstream) return;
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
              if (!editingWorkstream) return;
              removeWorkstream.mutate(
                {
                  workstreamId: editingWorkstream.id,
                  moveToWorkstreamId,
                },
                { onSuccess: () => setEditingWorkstream(null) },
              );
            }}
          />
          <AddWorkstreamFromCatalogDialog
            open={catalogWorkstreamsOpen}
            onOpenChange={setCatalogWorkstreamsOpen}
            workstreams={catalogWorkstreamsQuery.data?.workstreams ?? []}
            isLoading={catalogWorkstreamsQuery.isLoading}
            addingSlug={addingCatalogWorkstreamSlug}
            onAdd={(workstreamSlug) => {
              setAddingCatalogWorkstreamSlug(workstreamSlug);
              addCatalogWorkstream.mutate(workstreamSlug, {
                onSettled: () => setAddingCatalogWorkstreamSlug(null),
              });
            }}
          />
          <ResponsibilityDialog
            open={responsibilityTarget !== null}
            onOpenChange={(open) => {
              if (!open) setResponsibilityTarget(null);
            }}
            workstreamName={responsibilityTarget?.workstream.name ?? ""}
            responsibility={responsibilityTarget?.responsibility}
            teamMembers={teamMembers}
            saving={
              createResponsibility.isPending || updateResponsibility.isPending
            }
            removing={removeResponsibility.isPending}
            onSave={(values) => {
              if (!responsibilityTarget || !planId) return;
              const existing = responsibilityTarget.responsibility;
              if (existing) {
                updateResponsibility.mutate(
                  {
                    responsibilityId: existing.id,
                    fields: {
                      expectedVersion: existing.version,
                      title: values.title.trim(),
                      description: values.description.trim() || null,
                      suggestedOwnerRole:
                        values.suggestedOwnerRole.trim() || null,
                      priority: values.priority,
                      status: values.status,
                      assignedTeamMemberId: values.assignedTeamMemberId,
                      clearAssignedTeamMember:
                        values.assignedTeamMemberId === null,
                    },
                  },
                  { onSuccess: () => setResponsibilityTarget(null) },
                );
                return;
              }
              createResponsibility.mutate(
                {
                  title: values.title.trim(),
                  description: values.description.trim() || null,
                  suggestedOwnerRole:
                    values.suggestedOwnerRole.trim() || null,
                  priority: values.priority,
                  assignedTeamMemberId: values.assignedTeamMemberId,
                },
                { onSuccess: () => setResponsibilityTarget(null) },
              );
            }}
            onRemove={
              responsibilityTarget?.responsibility
                ? () => {
                    const responsibility =
                      responsibilityTarget.responsibility;
                    if (!responsibility) return;
                    removeResponsibility.mutate(
                      responsibility.id,
                      { onSuccess: () => setResponsibilityTarget(null) },
                    );
                  }
                : undefined
            }
          />

          {/* Arriving at Coordination with nothing to assign work to. Waits for
              the status query so it cannot flash before the answer is known. */}
          <CoordinationEntryPrompt
            budgetHref={eventId ? `/events/${eventId}/budget` : "#"}
            canGenerate={conceptApproval.approved}
            isGenerating={generatePlanning.isPending}
            open={
              proposalStatus.isSuccess &&
              !workstreamsGenerated &&
              !entryPromptDismissed
            }
            onGenerate={() => {
              setEntryPromptDismissed(true);
              runCoordinationHandoff();
            }}
            onOpenChange={(next) => {
              if (!next) setEntryPromptDismissed(true);
            }}
          />
        </>
      )}
    </DesignShell>
  );
}
