"use client";

import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { ImpactPreviewPanel } from "@eventorch/ui/lib/impact-preview";
import type { ImpactPreviewData } from "@eventorch/ui/lib/impact-preview";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { MainButton } from "@eventorch/ui/lib/button/index";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useIssueBlastRadius } from "../../hooks/use-corporate-plan";
import type { PlanImpactPreviewResponse } from "../../types/corporate-planning";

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
      <p className="text-xs text-foreground-muted line-clamp-2 mb-4">{issueLabel}</p>

      {blastQuery.isLoading ? (
        <div className="space-y-3 py-2">
          <Skeleton className="h-16 w-full" />
          <Skeleton className="h-12 w-full" />
          <Skeleton className="h-12 w-full" />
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
            <MainButton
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
            </MainButton>
          ) : null}
        </div>
      ) : null}
    </AppDialog>
  );
}
