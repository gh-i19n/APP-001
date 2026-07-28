"use client";

import { Button } from "@eventorch/ui/components/button";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import {
  useBaselineCoordinationMutation,
  useApplyDeliveryPackageTemplateMutation,
  useCoordinationCommercialWorkspace,
} from "../../hooks/use-corporate-plan";
import { useEventTeamMembers } from "../../hooks/use-planner-event";
import { DesignShell } from "../dashboards/shared/design-shell";
import {
  CreateDeliveryPackageDialog,
  type DeliveryPackageDraft,
} from "./create-delivery-package-dialog";
import { DeliveryPackageBoard } from "./delivery-package-board";
import { DeliveryPackageBlueprintPanel } from "./delivery-package-blueprint-panel";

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
  const applyTemplate = useApplyDeliveryPackageTemplateMutation(eventId);
  const [templatesOpen, setTemplatesOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [packageDraft, setPackageDraft] = useState<DeliveryPackageDraft | null>(
    null,
  );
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
                Organise each event outcome in one place: its owner, budget,
                required services, tasks, and outputs that need approval.
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              {eventId ? (
                <Button asChild variant="outline">
                  <Link href={`/events/${eventId}/coordination/timeline`}>
                    <Icon name="Diagram" size={14} />
                    Timeline & dependencies
                  </Link>
                </Button>
              ) : null}
              <Button
                disabled={!workspace?.guardrail?.confirmedAt}
                onClick={() => setTemplatesOpen(true)}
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
                      Confirm the event budget first
                    </p>
                    <p className="mt-1 text-sm text-ink-4">
                      Confirm the client target and maximum budget in Concept
                      before adding delivery packages.
                    </p>
                  </div>
                </div>
              </CardContent>
            </Card>
          ) : null}

          <div className="mt-6 grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {[
              ["Authorised", workspace?.position?.authorised],
              ["Planned for packages", workspace?.position?.allocated],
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

          <DeliveryPackageBlueprintPanel
            open={templatesOpen}
            packages={workspace?.packages ?? []}
            onCreateCustom={() => {
              setTemplatesOpen(false);
              setPackageDraft(null);
              setCreateOpen(true);
            }}
            onCompleteBlueprint={(packageId, draft) => {
              applyTemplate.mutate({
                packageId,
                contents: {
                  budgetPurposes: draft.budgetPurposes,
                  providerServices: draft.providerServices,
                  deliverables: draft.deliverables,
                  tasks: draft.tasks,
                },
              });
              setTemplatesOpen(false);
            }}
            onSelectBlueprint={(draft) => {
              setTemplatesOpen(false);
              setPackageDraft(draft);
              setCreateOpen(true);
            }}
            onOpenChange={setTemplatesOpen}
          />

          <DeliveryPackageBoard
            eventId={eventId}
            isLoading={workspaceQuery.isLoading}
            packages={workspace?.packages ?? []}
            teamMembers={teamQuery.data ?? []}
            onCreate={() => setTemplatesOpen(true)}
          />

          {workspace?.packages.length ? (
            <section className="mt-8 flex flex-col gap-4 border-t border-rule pt-6 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-sm font-semibold text-ink">
                  {workspace.plan?.latestBaselineVersion
                    ? `Approved plan version ${workspace.plan.latestBaselineVersion}`
                    : "Ready to approve the delivery plan?"}
                </h2>
                <p className="mt-1 max-w-2xl text-sm leading-relaxed text-ink-4">
                  Check Readiness first. Approval saves a permanent version of
                  the packages, owners, dates, deliverables, services, and
                  budget you have agreed.
                </p>
              </div>
              <Button
                disabled={!workspace.plan || baseline.isPending}
                variant="outline"
                onClick={() => baseline.mutate(undefined)}
              >
                <Icon name="CheckCircle" size={14} />
                {baseline.isPending
                  ? "Approving plan…"
                  : workspace.plan?.latestBaselineVersion
                    ? "Approve updated plan"
                    : "Approve plan for delivery"}
              </Button>
            </section>
          ) : null}

          {eventId ? (
            <CreateDeliveryPackageDialog
              eventId={eventId}
              initialDraft={packageDraft}
              open={createOpen}
              teamMembers={teamQuery.data ?? []}
              onOpenChange={(next) => {
                setCreateOpen(next);
                if (!next) setPackageDraft(null);
              }}
            />
          ) : null}
        </section>
      )}
    </DesignShell>
  );
}
