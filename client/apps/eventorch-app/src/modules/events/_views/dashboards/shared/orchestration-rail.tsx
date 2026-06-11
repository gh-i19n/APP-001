"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { useState } from "react";
import { Icon } from "@eventorch/ui/lib/icons/icon";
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
        <div className="font-serif text-3xl font-medium leading-none mt-1">
          {day}
        </div>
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

  const dodItems = data.definitionOfDone.items;
  const completedItems = dodItems.filter((item) => item.complete).length;
  const totalItems = dodItems.length;
  const planningProgress = data.readiness.overall;

  // Parse unscoped critical service names from the DoD item detail string
  const criticalDodItem = dodItems.find(
    (i) => i.code === "CRITICAL_SERVICES_SCOPED",
  );
  const unscopedNames: string[] = [];
  if (criticalDodItem && !criticalDodItem.complete) {
    const match = criticalDodItem.detail.match(/still unscoped:\s*(.+)\.$/);
    if (match?.[1]) {
      unscopedNames.push(
        ...match[1]
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean),
      );
    }
  }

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
      className={`hide-scrollbar order-3 border-t border-rule bg-paper p-4 pb-8 sm:p-6 xl:sticky xl:top-28 xl:order-none xl:max-h-[calc(100dvh-106px)] xl:overflow-y-auto xl:border-l xl:border-t-0 xl:p-7 xl:pb-10 ${collapsed ? "!overflow-hidden !p-0 !border-0 !min-w-0 xl:!overflow-y-hidden xl:!p-0 xl:!pb-0 xl:!border-l-0" : ""}`}
    >
      <div style={collapsed ? { minWidth: 391 } : undefined}>
        {active === "brief" && selectedWorkstream ? (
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
                    href={`/events/${eventId}/planning/services?service=${svc.id}`}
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

        {/* ── Plan readiness + checklist ── */}
        <section className="mb-7">
          {/* Summary card: dial + title + unscoped services */}
          <div className="grid grid-cols-[auto_1fr] gap-3.5 p-3.5 bg-eo-card border border-rule rounded-lg mb-3">
            <div
              className="relative grid place-items-center w-12 h-12 rounded-full flex-shrink-0 self-start"
              style={{
                background: `conic-gradient(var(--accent) ${planningProgress}%, var(--rule) 0)`,
              }}
            >
              <span className="absolute inset-1 bg-eo-card rounded-full" />
              <span className="relative z-[1] font-serif text-xs font-medium text-ink">
                {planningProgress}
              </span>
            </div>
            <div className="min-w-0">
              <div className="text-xs font-semibold text-ink">
                {data.definitionOfDone.canApprove
                  ? "Ready to approve"
                  : "Planning in progress"}
              </div>
              <div className="text-ink-4 text-xs mt-0.5">
                {planningProgress}% scoped · {completedItems}/{totalItems}{" "}
                checks passed
              </div>
              {unscopedNames.length > 0 ? (
                <div className="mt-2">
                  <div className="text-xs font-semibold text-warn uppercase tracking-widest mb-1.5">
                    {unscopedNames.length} critical service
                    {unscopedNames.length > 1 ? "s" : ""} unscoped
                  </div>
                  <div className="flex flex-wrap gap-1">
                    {unscopedNames.map((name) => (
                      <Link
                        key={name}
                        href={`/events/${eventId}/planning/services`}
                        className="inline-flex items-center px-1.5 py-0.5 rounded bg-warn/8 border border-warn/20 text-xs text-warn hover:bg-warn/15 transition-colors no-underline leading-snug"
                      >
                        {name}
                      </Link>
                    ))}
                  </div>
                </div>
              ) : null}
            </div>
          </div>

          {/* Full checklist — all items with check/clock icon bullets */}
          <div className="flex flex-col gap-1.5">
            {dodItems.map((item) => (
              <div
                key={item.code}
                className="flex items-start gap-2.5 bg-eo-card border border-rule rounded-md p-2.5"
              >
                <span
                  className={`flex-shrink-0 w-4 h-4 rounded-full grid place-items-center mt-px ${
                    item.complete
                      ? "bg-ok-tint text-ok"
                      : "bg-warn-tint text-warn"
                  }`}
                >
                  <Icon name={item.complete ? "Check" : "Clock"} size={9} />
                </span>
                <div className="min-w-0 flex-1">
                  <div
                    className={`text-xs font-medium leading-snug ${item.complete ? "text-ink-4" : "text-ink"}`}
                  >
                    {item.label}
                  </div>
                  {item.detail && item.code !== "CRITICAL_SERVICES_SCOPED" ? (
                    <p className="text-xs text-ink-4 leading-snug mt-0.5 m-0">
                      {item.detail}
                    </p>
                  ) : null}
                </div>
              </div>
            ))}
            <div className="mt-0.5 px-1">
              <span className="text-xs text-ink-5">
                {completedItems} of {totalItems} checks passed
              </span>
            </div>
          </div>
        </section>

        {active !== "brief" ? (
          <section className="mb-7">
            <MiniCalendar />
            <div className="mt-2 text-center text-xs text-ink-4 font-mono tabular-nums bg-eo-card border border-rule rounded-lg py-1.5">
              {data.event.daysToGo !== null
                ? `${data.event.daysToGo} days to go`
                : (data.event.dates?.split(" - ")[0] ?? "Dates pending")}
            </div>
          </section>
        ) : null}

        {active !== "brief" ? (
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
                    <div className="h-1 rounded-full overflow-hidden bg-rule">
                      <span
                        className={`block h-full rounded-full ${toneClass(ws.status)}`}
                        style={{ width: `${ws.progress}%` }}
                      />
                    </div>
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
                  href={`/events/${eventId}/coordination`}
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
