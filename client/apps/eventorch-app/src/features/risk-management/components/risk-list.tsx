"use client";

import {
  riskQueueHeadline,
  riskStatusLabel,
} from "@/features/risk-management/utilities/risk-presentation";
import type { EventRisk } from "@eventorch/api/contracts/event-risk";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import {
  DataTable,
  type DataTableProperties,
} from "@eventorch/ui/components/data-table/index";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { EmptyRiskRegisterIllustration } from "@eventorch/ui/illustrations/empty-risk-register-illustration";
import { cn } from "@eventorch/ui/lib/utils";
import { Badge } from "@eventorch/ui/primitives/badge";
import type { ReactNode } from "react";

interface RiskListProperties {
  readonly title: string;
  readonly description?: string;
  readonly risks: EventRisk[];
  readonly canManage: boolean;
  readonly packageName: (id: string | null) => string | null;
  readonly onReview: (risk: EventRisk, trigger: HTMLElement) => void;
  readonly emptyIllustration?: ReactNode;
}

export function RiskList({
  title,
  description,
  risks,
  canManage,
  packageName,
  onReview,
  emptyIllustration,
}: RiskListProperties) {
  return (
    <section className={cn("flex min-w-0 flex-col gap-4")}>
      <div className={cn("flex flex-col gap-1")}>
        <h2 className={cn("m-0 text-lg font-semibold")}>{title}</h2>
        {description ? (
          <p className={cn("m-0 text-sm text-foreground-muted")}>
            {description}
          </p>
        ) : null}
      </div>
      {risks.length ? (
        <>
          <p className={cn("m-0 text-xs text-foreground-muted md:hidden")}>
            Scroll horizontally to see likelihood, impact, and review action.
          </p>
          <DataTable<EventRisk>
            columns={riskColumns(canManage, packageName, onReview)}
            data={risks}
            enableColumnVisibility={false}
            enableRowSelection={false}
            getRowId={(risk) => risk.id}
            showPagination={false}
            tableContainerClassName="rounded-none border-0 bg-transparent"
          />
        </>
      ) : (
        <EmptyState
          illustration={emptyIllustration ?? <EmptyRiskRegisterIllustration />}
          title="No risks in this group"
          description="Risks matching this group and the matrix filter will appear here."
          align="center"
        />
      )}
    </section>
  );
}

function riskColumns(
  canManage: boolean,
  packageName: RiskListProperties["packageName"],
  onReview: RiskListProperties["onReview"],
): DataTableProperties<EventRisk>["columns"] {
  return [
    {
      id: "riskAndPackage",
      header: "Risk and package",
      cell: ({ row }) => {
        const risk = row.original;

        return (
          <div className={cn("flex min-w-0 flex-col gap-1")}>
            <span className={cn("break-words font-medium leading-5")}>
              {riskQueueHeadline(risk)}
            </span>
            <span className={cn("text-[13px] leading-5 text-foreground-muted")}>
              {packageName(risk.affectedPackageId) ?? "Event-wide"}
            </span>
            {risk.status !== "CANDIDATE" ? (
              <div>
                <Badge variant="secondary">
                  {riskStatusLabel(risk.status)}
                </Badge>
              </div>
            ) : null}
          </div>
        );
      },
    },
    {
      accessorKey: "likelihood",
      header: "Likelihood",
      cell: ({ row }) => row.original.likelihood.toLowerCase(),
    },
    {
      accessorKey: "impact",
      header: "Impact",
      cell: ({ row }) => row.original.impact.toLowerCase(),
    },
    {
      id: "review",
      header: "Review",
      cell: ({ row }) => {
        const risk = row.original;

        return (
          <ActionButton
            type="button"
            variant="outline"
            size="sm"
            className={cn("min-h-11 whitespace-nowrap sm:min-h-8")}
            aria-haspopup="dialog"
            aria-label={`${canManage ? "Review" : "View"} risk: ${riskQueueHeadline(risk)}`}
            icon={<Icon name="ArrowRight2" size={14} />}
            isRightIconVisible
            onClick={(event) => onReview(risk, event.currentTarget)}
          >
            {canManage ? "Review risk" : "View risk"}
          </ActionButton>
        );
      },
    },
  ];
}
