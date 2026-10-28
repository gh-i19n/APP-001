"use client";

import { BigIdeaSection } from "@/features/concept/components/big-idea-section";
import { ObjectivesDraftBanner } from "@/features/concept/components/objectives-draft-banner";
import { ObjectivesEditor } from "@/features/concept/components/objectives-editor";
import {
  useBigIdea,
  useObjectives,
} from "@/features/concept/hooks/use-planning";
import { DesignShell } from "@/features/event-workspace/components/design-shell";
import { useEventAuthorization } from "@/features/event-workspace/hooks/use-planner-event";
import { usePlanningDashboardSnapshotByEvent } from "@/features/event-workspace/hooks/use-planning";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { SuccessModal } from "@eventorch/ui/components/success-modal";
import { cn } from "@eventorch/ui/lib/utils";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";

/** Keeps the direction primary and objectives available as a compact reference. */
export function BigIdeaView() {
  const router = useRouter();
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const snapshotQuery = usePlanningDashboardSnapshotByEvent(eventId);
  const planId = snapshotQuery.data?.overview.planId;
  const bigIdeaQuery = useBigIdea(planId);
  const objectivesQuery = useObjectives(planId);
  const bigIdea = bigIdeaQuery.data;
  const [approvalDialogOpen, setApprovalDialogOpen] = useState(false);
  const approvalStorageKey =
    eventId && bigIdea?.status === "APPROVED"
      ? `eventorch:big-idea-approval-seen:${eventId}:${bigIdea.version ?? "current"}`
      : null;

  useEffect(() => {
    if (!approvalStorageKey) {
      setApprovalDialogOpen(false);
      return;
    }
    try {
      if (window.localStorage.getItem(approvalStorageKey) === "true") return;
    } catch {
      // Keep the approval message available when browser storage is disabled.
    }
    setApprovalDialogOpen(true);
  }, [approvalStorageKey]);

  const closeApprovalDialog = () => {
    if (approvalStorageKey) {
      try {
        window.localStorage.setItem(approvalStorageKey, "true");
      } catch {
        // The dialog still closes if browser storage is disabled.
      }
    }
    setApprovalDialogOpen(false);
  };

  const hasDirection = Boolean(bigIdea?.bigIdea || bigIdea?.theme);
  const showPrerequisiteGrid =
    !hasDirection && !bigIdeaQuery.isLoading && !bigIdeaQuery.isError;
  const fillObjectiveEmptyState =
    showPrerequisiteGrid && (objectivesQuery.data?.length ?? 0) === 0;
  const [objectiveEditorOpen, setObjectiveEditorOpen] = useState(false);
  const conceptLocked = snapshotQuery.data?.overview.conceptLocked ?? false;
  const authorization = useEventAuthorization(eventId);
  const canEditConcept = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
        }
      : null,
    "EDIT_CONCEPT",
  );
  const readOnly = conceptLocked || !canEditConcept;
  const objectivesReadOnly = readOnly || bigIdea?.status === "APPROVED";

  return (
    <DesignShell active="concept">
      <PageContainer as="section">
        <PageHeader
          title="Big Idea"
          description="Shape the event direction, then share it with the client for approval."
        />

        <ConceptLayout
          eventId={eventId}
          planId={planId}
          readOnly={readOnly}
          objectivesReadOnly={objectivesReadOnly}
          hasDirection={hasDirection}
          showPrerequisiteGrid={showPrerequisiteGrid}
          fillObjectiveEmptyState={fillObjectiveEmptyState}
          objectiveEditorOpen={objectiveEditorOpen}
          onObjectiveEditorOpenChange={setObjectiveEditorOpen}
        />

        <SuccessModal
          description={`The client approved Big Idea version ${bigIdea?.version ?? "current"}. Continue to the Budget Estimate to confirm the spending ceiling.`}
          actions={
            <>
              <ActionButton
                className="min-h-11 sm:min-h-9"
                onClick={closeApprovalDialog}
                size="default"
                type="button"
                variant="outline"
              >
                Stay on Big Idea
              </ActionButton>
              <ActionButton
                className="min-h-11 sm:min-h-9"
                onClick={() => {
                  closeApprovalDialog();
                  if (eventId)
                    router.push(`/events/${eventId}/concept/commercial`);
                }}
                size="default"
                type="button"
                variant="primary"
              >
                Continue to Budget Estimate
                <Icon className="ml-2" name="ArrowRight" size={14} />
              </ActionButton>
            </>
          }
          onOpenChange={(open) => {
            if (open) setApprovalDialogOpen(true);
            else closeApprovalDialog();
          }}
          open={approvalDialogOpen}
          title="Big Idea approved"
        />
      </PageContainer>
    </DesignShell>
  );
}

function ConceptLayout({
  eventId,
  planId,
  readOnly,
  objectivesReadOnly,
  hasDirection,
  showPrerequisiteGrid,
  fillObjectiveEmptyState,
  objectiveEditorOpen,
  onObjectiveEditorOpenChange,
}: {
  readonly eventId?: string;
  readonly planId?: string;
  readonly readOnly: boolean;
  readonly objectivesReadOnly: boolean;
  readonly hasDirection: boolean;
  readonly showPrerequisiteGrid: boolean;
  readonly fillObjectiveEmptyState: boolean;
  readonly objectiveEditorOpen: boolean;
  readonly onObjectiveEditorOpenChange: (open: boolean) => void;
}) {
  const objectives = planId ? (
    <aside
      className={cn(
        "min-w-0",
        fillObjectiveEmptyState && "h-full",
        hasDirection && "h-fit lg:sticky lg:top-24 lg:self-start",
      )}
      id="objectives"
    >
      <section
        className={cn(
          "rounded-lg bg-surface-subtle p-5",
          fillObjectiveEmptyState && "flex h-full flex-col",
        )}
      >
        <h2 className="m-0 text-base font-semibold text-foreground">
          Strategic objectives
        </h2>
        <p className="m-0 mt-1 mb-5 text-xs leading-relaxed text-foreground-muted">
          The outcomes this direction should support.
        </p>
        <ObjectivesEditor
          className={fillObjectiveEmptyState ? "min-h-0 flex-1" : undefined}
          planId={planId}
          eventId={eventId}
          onEditorOpenChange={onObjectiveEditorOpenChange}
          openEditor={objectiveEditorOpen}
          readOnly={objectivesReadOnly}
        />
      </section>
      {!showPrerequisiteGrid ? (
        <div className="mt-5">
          <ObjectivesDraftBanner
            eventId={eventId}
            planId={planId}
            canEdit={!readOnly}
          />
        </div>
      ) : null}
    </aside>
  ) : null;

  const objectiveDraftBanner = planId ? (
    <ObjectivesDraftBanner
      eventId={eventId}
      planId={planId}
      canEdit={!readOnly}
    />
  ) : null;

  return (
    <>
      <div
        className={cn(
          "mt-8 grid gap-8",
          showPrerequisiteGrid ? "items-stretch" : "items-start",
          showPrerequisiteGrid
            ? "lg:grid-cols-[minmax(0,7fr)_minmax(16rem,3fr)]"
            : hasDirection &&
                "lg:grid-cols-[minmax(0,1fr)_minmax(16rem,20rem)]",
        )}
      >
        <section
          className={cn("min-w-0", showPrerequisiteGrid && "h-full")}
          aria-label="Big Idea direction"
        >
          <BigIdeaSection
            onAddObjective={
              objectivesReadOnly
                ? undefined
                : () => onObjectiveEditorOpenChange(true)
            }
          />
        </section>
        {objectives}
      </div>
      {showPrerequisiteGrid && objectiveDraftBanner ? (
        <div className="mt-5">{objectiveDraftBanner}</div>
      ) : null}
    </>
  );
}
