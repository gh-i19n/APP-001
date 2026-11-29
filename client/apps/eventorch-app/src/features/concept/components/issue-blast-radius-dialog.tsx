"use client";

import { useIssueBlastRadius } from "@/features/concept/hooks/use-planning";
import type { PlanImpactPreviewResponse } from "@eventorch/api/contracts/corporate-planning";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import type { ImpactPreviewData } from "@eventorch/ui/components/impact-preview/index";
import { ImpactPreviewPanel } from "@eventorch/ui/components/impact-preview/index";
import { LoadingSkeleton } from "@eventorch/ui/components/loading-placeholder";

interface IssueBlastRadiusDialogProps {
  readonly open: boolean;
  readonly onClose: () => void;
  readonly eventId: string;
  readonly issueId: string;
  readonly issueLabel: string;
  readonly onLogAsRisk?: () => void;
}

function mapToImpactPreviewData(
  response: PlanImpactPreviewResponse,
): ImpactPreviewData {
  const bd = response.preview.budgetDelta;
  return {
    serviceImpacts: response.preview.serviceImpacts,
    budgetDelta: bd
      ? { estimatedDelta: bd.estimatedDelta, notes: bd.notes ?? undefined }
      : null,
    readinessDelta: response.preview.readinessDelta ?? null,
    blockingServiceIds: response.preview.blockingServiceIds,
  };
}

export function IssueBlastRadiusDialog({
  open,
  onClose,
  eventId,
  issueId,
  issueLabel,
  onLogAsRisk,
}: IssueBlastRadiusDialogProps) {
  const blastQuery = useIssueBlastRadius(
    open ? eventId : undefined,
    open ? issueId : undefined,
  );

  return (
    <AppDialog
      open={open}
      onOpenChange={(v) => !v && onClose()}
      title="Blast radius"
      className="max-w-lg!"
    >
      <p className="text-xs text-foreground-muted line-clamp-2 mb-4">
        {issueLabel}
      </p>

      {blastQuery.isLoading ? (
        <div className="space-y-3 py-2">
          <LoadingSkeleton className="h-16 w-full" />
          <LoadingSkeleton className="h-12 w-full" />
          <LoadingSkeleton className="h-12 w-full" />
        </div>
      ) : blastQuery.error ? (
        <p className="py-4 text-center text-sm text-danger">
          Unable to compute blast radius.
        </p>
      ) : blastQuery.data ? (
        <div className="space-y-3">
          <ImpactPreviewPanel
            data={mapToImpactPreviewData(blastQuery.data)}
            changedFieldLabel="this unresolved contradiction"
          />
          {onLogAsRisk ? (
            <ActionButton
              type="button"
              size="sm"
              variant="outline"
              className="w-full gap-2"
              onClick={() => {
                onClose();
                onLogAsRisk();
              }}
            >
              <Icon name="Flash" size={14} />
              Log as risk
            </ActionButton>
          ) : null}
        </div>
      ) : null}
    </AppDialog>
  );
}
