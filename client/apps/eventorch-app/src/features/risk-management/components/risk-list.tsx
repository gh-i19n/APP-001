"use client";

import {
  riskQueueHeadline,
  riskStatusLabel,
} from "@/features/risk-management/utilities/risk-presentation";
import type { EventRisk } from "@eventorch/api/contracts/event-risk";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { EmptyRiskRegisterIllustration } from "@eventorch/ui/illustrations/empty-risk-register-illustration";
import { cn } from "@eventorch/ui/lib/utils";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import {
  RecordTable,
  RecordTableCell,
  RecordTableHeading,
  RecordTableHeader,
} from "@eventorch/ui/components/record-table";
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
          <RecordTable
            label={`${title} risks`}
            className="min-w-[42rem]"
          >
            <RecordTableHeader>
              <tr>
                <RecordTableHeading>Risk and package</RecordTableHeading>
                <RecordTableHeading>Likelihood</RecordTableHeading>
                <RecordTableHeading>Impact</RecordTableHeading>
                <RecordTableHeading>Review</RecordTableHeading>
              </tr>
            </RecordTableHeader>
            <tbody>
              {risks.map((risk) => (
                <tr key={risk.id}>
                  <RecordTableCell className="whitespace-normal">
                    <div className="flex min-w-0 flex-col gap-1">
                      <span className="break-words font-medium leading-5">
                        {riskQueueHeadline(risk)}
                      </span>
                      <span className="text-[13px] leading-5 text-foreground-muted">
                        {packageName(risk.affectedPackageId) ?? "Event-wide"}
                      </span>
                      {risk.status !== "CANDIDATE" ? (
                        <div>
                          <StatusPill variant="secondary">
                            {riskStatusLabel(risk.status)}
                          </StatusPill>
                        </div>
                      ) : null}
                    </div>
                  </RecordTableCell>
                  <RecordTableCell className="capitalize">
                    {risk.likelihood.toLowerCase()}
                  </RecordTableCell>
                  <RecordTableCell className="capitalize">
                    {risk.impact.toLowerCase()}
                  </RecordTableCell>
                  <RecordTableCell>
                    <ActionButton
                      type="button"
                      variant="outline"
                      size="sm"
                      className="min-h-11 whitespace-nowrap sm:min-h-8"
                      aria-haspopup="dialog"
                      aria-label={`${canManage ? "Review" : "View"} risk: ${riskQueueHeadline(risk)}`}
                      icon={<Icon name="ArrowRight2" size={14} />}
                      isRightIconVisible
                      onClick={(event) => onReview(risk, event.currentTarget)}
                    >
                      {canManage ? "Review risk" : "View risk"}
                    </ActionButton>
                  </RecordTableCell>
                </tr>
              ))}
            </tbody>
          </RecordTable>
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
