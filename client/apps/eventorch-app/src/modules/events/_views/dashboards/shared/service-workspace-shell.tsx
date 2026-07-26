"use client";

import { Suspense } from "react";
import { toolRegistry, type ServiceBrief } from "@eventorch/tool-registry";
import { CommentThread } from "@eventorch/ui/lib/comment-thread";
import { useSession } from "@/lib/session";
import {
  useAddWorkComment,
  useAssignServiceOwner,
  useCreateServiceTask,
  useSaveServiceBrief,
  useServiceCoordination,
  useUpdateServiceTask,
  useWorkComments,
} from "../../../hooks/use-collaboration";
import { useEventTeamMembers } from "../../../hooks/use-planner-event";
import type { PlanningServiceNode } from "../../../types/corporate-planning";
import { GenericServiceBriefPanel } from "./generic-service-brief-panel";
import { ServiceBudgetLinkPanel } from "./service-budget-link-panel";
import { ServiceCoordinationOverview } from "./service-coordination-overview";
import { ServiceTaskPanel } from "./service-task-panel";
import { ServiceVendorDeliveryPanel } from "./service-vendor-delivery-panel";

// ---------------------------------------------------------------------------
// Loading skeleton shown while a tool's lazy chunk is fetching
// ---------------------------------------------------------------------------

function WorkspaceToolSkeleton() {
  return (
    <div className="flex flex-col gap-4 animate-pulse">
      <div className="h-10 rounded-lg bg-paper-2" />
      <div className="h-32 rounded-lg bg-paper-2" />
      <div className="h-10 rounded-lg bg-paper-2" />
    </div>
  );
}

// ---------------------------------------------------------------------------
// ServiceWorkspaceShell — public component
// ---------------------------------------------------------------------------

interface ServiceWorkspaceShellProps {
  readonly service: PlanningServiceNode;
  readonly planId: string;
  readonly eventId: string;
  // 'planner'     — configuring an external service spec to send to a provider
  // 'team-member' — internal team member executing a virtual service directly
  readonly mode: "planner" | "team-member";
  // Deterministic seed data extracted from the planning snapshot before mount.
  readonly initialData?: Record<string, unknown>;
}

export function ServiceWorkspaceShell({
  service,
  planId,
  eventId,
  mode,
  initialData,
}: ServiceWorkspaceShellProps) {
  const { data: session } = useSession();
  const tool = toolRegistry.resolveFor(service.category);
  const Tool = tool?.component;
  const workspace = useServiceCoordination(eventId, service.id);
  const teamMembers = useEventTeamMembers(eventId);
  const assignOwner = useAssignServiceOwner(eventId, service.id);
  const saveBrief = useSaveServiceBrief(eventId, service.id);
  const createTask = useCreateServiceTask(eventId, service.id);
  const updateTask = useUpdateServiceTask(eventId, service.id);
  const comments = useWorkComments(eventId, "SERVICE_REQUIREMENT", service.id);
  const addComment = useAddWorkComment(
    eventId,
    "SERVICE_REQUIREMENT",
    service.id,
  );

  if (workspace.isLoading || !workspace.data) {
    return <WorkspaceToolSkeleton />;
  }

  const persistedBrief = parseBrief(workspace.data.workspaceBriefJson);
  const displayComments = (comments.data ?? []).map((comment) => {
    const author = teamMembers.data?.find(
      (member) => member.userId === comment.authorId,
    );
    const isCurrentUser = comment.authorId === session?.user.id;
    return {
      id: comment.id,
      authorName: isCurrentUser
        ? (session?.user.employee.fullName ?? "You")
        : (author?.name ?? "Event collaborator"),
      authorInitials: initials(
        isCurrentUser ? session?.user.employee.fullName : author?.name,
      ),
      body: comment.body,
      timestamp: new Intl.DateTimeFormat(undefined, {
        dateStyle: "medium",
        timeStyle: "short",
      }).format(new Date(comment.createdAt)),
      isCurrentUser,
    };
  });

  async function handleBriefGenerated(brief: ServiceBrief) {
    await saveBrief.mutateAsync(JSON.stringify(brief));
  }

  return (
    <div className="space-y-5">
      <ServiceCoordinationOverview
        assigning={assignOwner.isPending}
        onAssignOwner={(teamMemberId) => assignOwner.mutate(teamMemberId)}
        teamMembers={teamMembers.data ?? []}
        workspace={workspace.data}
      />

      <div className="grid gap-5 lg:grid-cols-3">
        <div className="space-y-5 lg:col-span-2">
          {Tool ? (
            <Suspense fallback={<WorkspaceToolSkeleton />}>
              <Tool
                eventId={eventId}
                initialData={initialData}
                mode={mode}
                onBriefGenerated={(brief) => void handleBriefGenerated(brief)}
                planId={planId}
                serviceId={service.id}
              />
            </Suspense>
          ) : (
            <GenericServiceBriefPanel
              initialBrief={persistedBrief}
              onSave={handleBriefGenerated}
              saving={saveBrief.isPending}
              service={service}
            />
          )}

          {mode === "planner" ? (
            <ServiceBudgetLinkPanel
              budgetLineId={service.budgetLineId}
              eventId={eventId}
              planId={planId}
              serviceId={service.id}
              serviceWorkstreamCode={service.workstreamId}
            />
          ) : null}

          <ServiceVendorDeliveryPanel
            eventId={eventId}
            workspace={workspace.data}
          />

          <ServiceTaskPanel
            creating={createTask.isPending}
            onCreate={async (input) => {
              await createTask.mutateAsync(input);
            }}
            onUpdate={async (input) => {
              await updateTask.mutateAsync(input);
            }}
            teamMembers={teamMembers.data ?? []}
            updating={updateTask.isPending}
            workspace={workspace.data}
          />
        </div>

        <CommentThread
          comments={displayComments}
          loading={comments.isLoading}
          onSubmit={(body) => addComment.mutateAsync(body)}
          submitting={addComment.isPending}
          title="Service discussion"
        />
      </div>
    </div>
  );
}

function parseBrief(value: string | null): ServiceBrief | null {
  if (!value) return null;
  try {
    return JSON.parse(value) as ServiceBrief;
  } catch {
    return null;
  }
}

function initials(name?: string): string {
  if (!name) return "?";
  return name
    .split(" ")
    .map((part) => part[0])
    .join("")
    .slice(0, 2)
    .toUpperCase();
}
