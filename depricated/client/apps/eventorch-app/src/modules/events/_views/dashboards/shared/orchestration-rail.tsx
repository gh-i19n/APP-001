"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { Progress } from "@eventorch/ui/components/progress";
import type { EventorchData, EventorchSectionId } from "./design-types";
import { streamClass, toneClass } from "./design-utils";
import { WorkstreamServicesModal } from "./workstream-services-modal";
import { CreateServiceModal } from "./create-service-modal";
import {
  useAddCatalogServiceMutation,
  useRemoveCatalogServiceMutation,
  useWorkstreamCatalog,
} from "../../../hooks/use-corporate-plan";

function MiniCalendar() {
  const today = new Date();
  const month = today.toLocaleString("en-US", { month: "short" });
  const day = today.getDate();
  const dayName = today.toLocaleString("en-US", { weekday: "long" });

  return (
    <div className="bg-eo-card border border-rule rounded-lg overflow-hidden">
      <div className="bg-accent text-paper text-center py-2.5">
        <div className="text-xs uppercase tracking-widest font-semibold">
          {month}
        </div>
        <div className="text-3xl font-medium leading-none mt-1">{day}</div>
      </div>
      <div className="py-2 text-center">
        <div className="text-xs text-ink-4 font-medium">{dayName}</div>
      </div>
    </div>
  );
}

interface OrchestrationRailProperties {
  readonly active: EventorchSectionId;
  readonly data: EventorchData;
  readonly selectedWorkstreamId?: string | null;
  readonly collapsed?: boolean;
}

export function OrchestrationRail({
  active,
  data,
  selectedWorkstreamId,
  collapsed = false,
}: OrchestrationRailProperties) {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId = typeof params.eventId === "string" ? params.eventId : "";
  const [servicesModalOpen, setServicesModalOpen] = useState(false);
  const [createServiceModalOpen, setCreateServiceModalOpen] = useState(false);

  const handover = data.coordinationHandover;
  const coveragePercent = handover.coveragePercent;
  const blockerCount = handover.blockerCount;
  const warningCount = handover.warningCount;
  const outcomeLabel =
    coveragePercent >= 80
      ? "Ready for handover"
      : coveragePercent >= 50
        ? "In progress"
        : "Needs attention";
  const outcomeTone =
    coveragePercent >= 80 ? "ok" : coveragePercent >= 50 ? "warn" : "risk";
  const outcomeClass =
    outcomeTone === "ok"
      ? "text-ok"
      : outcomeTone === "warn"
        ? "text-warn"
        : "text-risk";

  const selectedWorkstream = selectedWorkstreamId
    ? (data.workstreams.find((w) => w.id === selectedWorkstreamId) ?? null)
    : null;

  const catalogQuery = useWorkstreamCatalog(
    servicesModalOpen ? data.planId : undefined,
    servicesModalOpen ? (selectedWorkstream?.id ?? undefined) : undefined,
  );
  const addCatalogService = useAddCatalogServiceMutation(
    data.planId,
    selectedWorkstream?.id,
    eventId,
  );
  const removeCatalogService = useRemoveCatalogServiceMutation(
    data.planId,
    selectedWorkstream?.id,
    eventId,
  );
  const [togglingSlug, setTogglingSlug] = useState<string | null>(null);

  function handleToggleService(serviceSlug: string, currentlyActive: boolean) {
    setTogglingSlug(serviceSlug);
    const mutation = currentlyActive ? removeCatalogService : addCatalogService;
    mutation.mutate(serviceSlug, { onSettled: () => setTogglingSlug(null) });
  }
  const workstreamServices = selectedWorkstream
    ? data.services
        .filter((s) => selectedWorkstream.serviceIds.includes(s.id))
        .sort((a, b) => a.name.localeCompare(b.name))
    : [];

  return (
    <aside
      aria-hidden={collapsed}
      className={`hide-scrollbar order-3 border-t border-rule bg-paper p-4 pb-8 transition-all sm:p-6 sm:border-t xl:sticky xl:top-28 xl:order-none xl:max-h-[calc(100vh-7rem)] xl:w-96 xl:shrink-0 xl:overflow-y-auto xl:border-l xl:border-t-0 xl:p-7 xl:pb-10 ${collapsed ? "!overflow-hidden !border-0 !p-0 xl:!w-0 xl:!overflow-y-hidden xl:!border-l-0 xl:!p-0 xl:!pb-0" : ""}`}
    >
      <div>
        {active === "plan" && selectedWorkstream ? (
          <section className="mb-7">
            <div className="flex items-center justify-between mb-3.5">
              <div>
                <h2 className="text-ink-4 text-xs font-medium tracking-widest uppercase">
                  Workstream services
                </h2>
                <p className="text-ink text-xs font-medium mt-1">
                  {selectedWorkstream.name}
                </p>
              </div>
            </div>
            <div className="flex flex-col gap-2">
              {!workstreamServices.length ? (
                <p className="text-ink-4 text-xs px-1">
                  No services mapped to this workstream.
                </p>
              ) : (
                workstreamServices.map((svc) => (
                  <Link
                    className="flex items-start gap-2.5 bg-eo-card border border-rule rounded-md p-2.5 hover:border-accent/40 hover:bg-accent-tint/30 transition-colors no-underline"
                    href={`/events/${eventId}/plan/services?service=${svc.id}`}
                    key={svc.id}
                  >
                    <span
                      className={`flex-shrink-0 w-1.5 h-1.5 mt-1.5 rounded-full ${
                        svc.tone === "ok"
                          ? "bg-ok"
                          : svc.tone === "warn"
                            ? "bg-warn"
                            : "bg-risk"
                      }`}
                    />
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-medium text-ink truncate">
                        {svc.name}
                      </div>
                      <div className="flex items-center gap-2 mt-0.5">
                        <span className="text-xs text-ink-4 font-mono">
                          {svc.code}
                        </span>
                        <span className="text-xs text-ink-5">
                          {svc.category?.replaceAll("_", " ").toLowerCase()}
                        </span>
                      </div>
                      {svc.owner && svc.owner !== "Unassigned" ? (
                        <div className="text-xs text-ink-4 mt-1">
                          {svc.ownerInitials ? (
                            <span className="inline-flex items-center gap-1">
                              <span className="grid place-items-center w-4 h-4 rounded-full bg-accent-tint text-accent-ink text-xs font-semibold">
                                {svc.ownerInitials}
                              </span>
                              {svc.owner}
                            </span>
                          ) : (
                            svc.owner
                          )}
                        </div>
                      ) : null}
                      {svc.risksCount > 0 ? (
                        <div className="flex items-center gap-1.5 mt-1.5">
                          <span className="text-xs text-risk font-medium">
                            {svc.risksCount} risk{svc.risksCount > 1 ? "s" : ""}
                          </span>
                        </div>
                      ) : null}
                    </div>
                    <span className="text-ink-4 text-xs font-mono tabular-nums shrink-0 pt-0.5">
                      {svc.readiness}%
                    </span>
                  </Link>
                ))
              )}
              <button
                type="button"
                onClick={() => setServicesModalOpen(true)}
                className="flex items-center justify-center gap-1.5 px-3 py-2 rounded-md border border-dashed border-accent/40 text-accent text-xs font-medium hover:bg-accent-tint/40 transition-colors mt-1"
              >
                <Icon name="Plus" size={12} />
                {workstreamServices.length
                  ? "Add more services"
                  : "Add services"}
              </button>
            </div>
          </section>
        ) : null}

        {/* ── Coordination handover ── */}
        <section className="mb-7">
          <div className="mb-3 flex gap-3.5 rounded-lg border border-rule bg-eo-card p-3.5">
            <div
              className={`grid size-12 shrink-0 place-items-center self-start rounded-full border ${outcomeTone === "ok" ? "border-ok bg-ok-tint" : outcomeTone === "warn" ? "border-warn bg-warn-tint" : "border-risk bg-risk-tint"}`}
            >
              <span className="text-xs font-medium text-ink">
                {coveragePercent}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <div className={`text-xs font-semibold ${outcomeClass}`}>
                  {outcomeLabel}
                </div>
                <span className="text-xs text-ink-4">
                  {blockerCount} blocker{blockerCount === 1 ? "" : "s"} ·{" "}
                  {warningCount} warning{warningCount === 1 ? "" : "s"}
                </span>
              </div>
              <div className="text-ink-4 text-xs mt-0.5">
                {coveragePercent}% checklist coverage
              </div>
              <div className="mt-2 flex flex-wrap gap-1.5">
                {handover.groups.map((group) => {
                  const incompleteCount = group.checks.filter(
                    (check) => !check.complete,
                  ).length;
                  if (incompleteCount === 0) return null;
                  return (
                    <Link
                      className="inline-flex items-center gap-1 rounded-full border border-rule bg-paper px-1.5 py-px text-[0.625rem] text-ink-4 no-underline transition-colors hover:border-accent/40 hover:text-ink"
                      href={
                        eventId
                          ? `/events/${eventId}/plan/understanding`
                          : "/events"
                      }
                      key={group.code}
                    >
                      <span>{group.label}</span>
                      <span className="font-mono text-xs">
                        {incompleteCount}
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>
          </div>

          <div className="flex flex-col gap-2">
            {handover.groups.map((group) => (
              <div
                className="rounded-md border border-rule bg-eo-card p-3"
                key={group.code}
              >
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <div className="text-xs font-semibold uppercase tracking-widest text-ink-4">
                      {group.label}
                    </div>
                    <div className="text-xs text-ink-4 mt-0.5">
                      {group.checks.length} check
                      {group.checks.length === 1 ? "" : "s"}
                    </div>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {group.checks.some(
                      (check) =>
                        !check.complete && check.severity === "BLOCKER",
                    ) ? (
                      <span className="rounded-full bg-warn-tint px-2 py-0.5 text-xs font-medium text-warn">
                        blockers
                      </span>
                    ) : null}
                    {group.checks.some(
                      (check) =>
                        !check.complete && check.severity === "WARNING",
                    ) ? (
                      <span className="rounded-full bg-ink/10 px-2 py-0.5 text-xs font-medium text-ink-4">
                        warnings
                      </span>
                    ) : null}
                  </div>
                </div>
                <div className="mt-2 flex flex-col gap-1.5">
                  {group.checks.slice(0, 3).map((check) => (
                    <Link
                      className={`flex items-start gap-2.5 rounded-md border p-2.5 no-underline transition-colors ${
                        check.complete
                          ? "border-rule bg-paper hover:border-ok/30"
                          : check.severity === "BLOCKER"
                            ? "border-warn/20 bg-warn-tint/15 hover:border-warn/40"
                            : "border-rule bg-paper hover:border-accent/20"
                      }`}
                      href={
                        check.route ??
                        (eventId
                          ? `/events/${eventId}/plan/understanding`
                          : "/events")
                      }
                      key={check.code}
                    >
                      <span
                        className={`mt-0.5 grid size-4 shrink-0 place-items-center rounded-full ${
                          check.complete
                            ? "bg-ok-tint text-ok"
                            : check.severity === "BLOCKER"
                              ? "bg-warn-tint text-warn"
                              : "bg-ink/10 text-ink-4"
                        }`}
                      >
                        <Icon
                          name={check.complete ? "Check" : "Clock"}
                          size={8}
                        />
                      </span>
                      <span className="min-w-0">
                        <span className="block text-xs font-medium text-ink">
                          {check.label}
                        </span>
                        <span className="mt-0.5 block text-xs leading-snug text-ink-4">
                          {check.detail}
                        </span>
                      </span>
                    </Link>
                  ))}
                </div>
              </div>
            ))}
          </div>
        </section>

        {active !== "plan" ? (
          <section className="mb-7">
            <MiniCalendar />
            <div className="mt-2 text-center text-xs text-ink-4 font-mono tabular-nums bg-eo-card border border-rule rounded-lg py-1.5">
              {data.event.daysToGo !== null
                ? `${data.event.daysToGo} days to go`
                : (data.event.dates?.split(" - ")[0] ?? "Dates pending")}
            </div>
          </section>
        ) : null}

        {active !== "plan" ? (
          <section className="mb-7">
            <h2 className="text-ink-4 text-xs font-medium tracking-widest uppercase mb-3.5">
              Workstreams
            </h2>
            <div className="flex flex-col gap-2.5">
              {data.workstreams.length ? (
                data.workstreams.map((ws) => (
                  <div className="text-xs" key={ws.id}>
                    <div className="flex items-center gap-2 mb-1">
                      <span
                        className={`inline-block flex-shrink-0 w-px h-4 rounded-full ${streamClass(ws.tone)}`}
                      />
                      <span className="font-medium text-ink flex-1 truncate">
                        {ws.name}
                      </span>
                      <span className="font-mono tabular-nums text-ink-4">
                        {ws.progress}%
                      </span>
                    </div>
                    <Progress
                      className={`h-1 ${toneClass(ws.status)}`}
                      value={ws.progress}
                    />
                  </div>
                ))
              ) : (
                <p className="text-ink-4 text-xs">
                  No workstreams in the current snapshot.
                </p>
              )}
            </div>
          </section>
        ) : null}

        {/* ── Risk signals — link to graph highlighting the related service node ── */}
        {data.risks.length > 0 ? (
          <section className="mb-7">
            <h2 className="text-ink-4 text-xs font-medium tracking-widest uppercase mb-3.5">
              Risk signals
            </h2>
            <div className="flex flex-col gap-1.5">
              {data.risks.slice(0, 5).map((risk) => (
                <Link
                  key={risk.code}
                  href={`/events/${eventId}/plan/dependencies`}
                  className="group flex items-start gap-2.5 bg-eo-card border border-rule rounded-md p-2.5 hover:border-risk/30 hover:bg-risk-tint/20 transition-colors no-underline"
                >
                  <span
                    className={`flex-shrink-0 w-1.5 h-1.5 mt-1 rounded-full ${risk.level === "crit" || risk.level === "high" ? "bg-warn" : "bg-accent"}`}
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs text-ink-3 leading-snug m-0 line-clamp-2">
                      {risk.note || risk.title}
                    </p>
                    {risk.serviceCode ? (
                      <span className="text-xs font-mono text-ink-5 mt-0.5 block">
                        {risk.serviceCode}
                      </span>
                    ) : null}
                  </div>
                  <svg
                    className="flex-shrink-0 w-3 h-3 mt-px text-ink-5 group-hover:text-risk transition-colors"
                    viewBox="0 0 12 12"
                    fill="none"
                  >
                    <path
                      d="M2.5 6h7M6.5 3l3 3-3 3"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </Link>
              ))}
            </div>
          </section>
        ) : null}

        <WorkstreamServicesModal
          open={servicesModalOpen}
          onOpenChange={setServicesModalOpen}
          workstreamName={selectedWorkstream?.name ?? ""}
          services={catalogQuery.data?.services ?? []}
          isLoading={catalogQuery.isLoading}
          togglingSlug={togglingSlug}
          onToggle={handleToggleService}
          onCreateService={() => setCreateServiceModalOpen(true)}
        />
        <CreateServiceModal
          open={createServiceModalOpen}
          onOpenChange={setCreateServiceModalOpen}
          planId={data.planId}
          eventId={eventId}
          defaultWorkstreamId={selectedWorkstream?.id ?? null}
          workstreams={data.workstreams.map((ws) => ({
            id: ws.id,
            label: ws.name,
          }))}
        />
      </div>
    </aside>
  );
}
