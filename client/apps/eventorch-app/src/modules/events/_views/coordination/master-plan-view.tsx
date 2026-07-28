"use client";

import { Button } from "@eventorch/ui/components/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams } from "next/navigation";
import { useState } from "react";
import {
  useBaselineCoordinationMutation,
  useCoordinationCommercialWorkspace,
} from "../../hooks/use-corporate-plan";
import { useEventTeamMembers } from "../../hooks/use-planner-event";
import { DesignShell } from "../dashboards/shared/design-shell";
import { CreateDeliveryPackageDialog } from "./create-delivery-package-dialog";
import { DeliveryPackageBoard } from "./delivery-package-board";

/** Formats a commercial projection with the event's own currency. */
function formatMoney(
  amount: number | null | undefined,
  currency: string,
): string {
  return new Intl.NumberFormat(undefined, {
    style: "currency",
    currency,
    maximumFractionDigits: 0,
  }).format(amount ?? 0);
}

/**
 * Master Plan now renders ADR-020's package portfolio rather than generating
 * services from budget categories. Every card is an owned, costed outcome.
 */
export function MasterPlanView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const workspaceQuery = useCoordinationCommercialWorkspace(eventId);
  const teamQuery = useEventTeamMembers(eventId ?? "");
  const baseline = useBaselineCoordinationMutation(eventId);
  const [createOpen, setCreateOpen] = useState(false);
  const workspace = workspaceQuery.data;
  const currency =
    workspace?.budget?.currency ?? workspace?.guardrail?.currency ?? "GBP";

  return (
    <DesignShell active="coordination">
      {() => (
        <section className="mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pb-14">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-xs font-semibold uppercase tracking-widest text-accent">
                Coordination
              </p>
              <h1 className="mt-1 font-serif text-3xl font-semibold text-ink">
                Delivery packages
              </h1>
              <p className="mt-1 max-w-3xl text-sm leading-relaxed text-ink-4">
                Turn approved scope into outcomes with one accountable owner,
                explicit funding, provider engagements, tasks, and accepted
                deliverables.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Button
                disabled={!workspace?.plan || baseline.isPending}
                variant="outline"
                onClick={() => baseline.mutate(undefined)}
              >
                <Icon name="CheckCircle" size={14} />
                {baseline.isPending ? "Baselining…" : "Baseline coordination"}
              </Button>
              <Button
                disabled={!workspace?.guardrail?.confirmedAt}
                onClick={() => setCreateOpen(true)}
              >
                <Icon name="Plus" size={14} />
                Add delivery package
              </Button>
            </div>
          </div>

          {!workspace?.guardrail?.confirmedAt && !workspaceQuery.isLoading ? (
            <Card className="mt-6 border border-warning bg-warning-50">
              <CardContent>
                <div className="flex items-start gap-3">
                  <Icon
                    className="mt-0.5 text-warning"
                    name="AlertTriangle"
                    size={18}
                  />
                  <div>
                    <p className="text-sm font-semibold text-ink">
                      Confirm the Concept commercial guardrail first
                    </p>
                    <p className="mt-1 text-sm text-ink-4">
                      Coordination starts from the client budget target and
                      ceiling. It no longer imports or generates delivery scope
                      from a detailed Concept estimate.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Authorised", workspace?.position?.authorised],
              ["Allocated", workspace?.position?.allocated],
              ["Forecast", workspace?.position?.forecast],
              ["Committed", workspace?.position?.committed],
            ].map(([label, value]) => (
              <Card className="border border-rule bg-eo-card py-4" key={label}>
                <CardHeader className="px-4">
                  <CardTitle className="text-xs font-medium text-ink-4">
                    {label}
                  </CardTitle>
                </CardHeader>
                <CardContent className="px-4">
                  <p className="font-serif text-2xl font-semibold text-ink">
                    {formatMoney(value as number | undefined, currency)}
                  </p>
                </CardContent>
              </Card>
            ))}
          </div>

          <DeliveryPackageBoard
            eventId={eventId}
            isLoading={workspaceQuery.isLoading}
            packages={workspace?.packages ?? []}
            teamMembers={teamQuery.data ?? []}
            onCreate={() => setCreateOpen(true)}
          />

          {eventId ? (
            <CreateDeliveryPackageDialog
              eventId={eventId}
              open={createOpen}
              teamMembers={teamQuery.data ?? []}
              onOpenChange={setCreateOpen}
            />
          ) : null}
        </section>
      )}
    </DesignShell>
  );
}
