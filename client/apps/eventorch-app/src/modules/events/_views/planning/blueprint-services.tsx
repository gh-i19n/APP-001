"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import { EventWorkspaceShell } from "../../components/event-workspace-shell";
import { serviceDisplayToneVariant } from "../../lib/service-display";
import { timingLabels } from "../orchestration-dashboard/data";
import { timingTone, formatCurrency } from "../orchestration-dashboard/helpers";
import { useServicesByEvent } from "../../hooks/use-planning-services";
import type {
  ServiceApiItem,
  ServiceDisplay,
} from "../../services/services.service";
import Link from "next/link";
import { useParams } from "next/navigation";
import type { ServiceStatus, ServiceTiming } from "../../types/orchestration";

interface DisplayService {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly timing: ServiceTiming;
  readonly status: ServiceStatus;
  readonly display: ServiceDisplay;
  readonly providerId: string | null;
  readonly provider: string | null;
  readonly budget: number | null;
}

function toDisplayService(api: ServiceApiItem): DisplayService {
  return {
    id: api.id,
    code: api.code,
    name: api.name,
    timing: api.timing,
    status: api.status,
    display: api.display,
    providerId: api.providerId,
    provider: api.providerName ?? null,
    budget: api.budgetPlanned ?? null,
  };
}

const timingColumns: readonly ServiceTiming[] = [
  "PRE_EVENT",
  "HYBRID",
  "EVENT_DAY",
  "POST_EVENT",
];

export function BlueprintServicesView() {
  const params = useParams<{ eventId: string }>();
  const eventId = params.eventId;
  const { data: apiServices, isLoading, isError } = useServicesByEvent(eventId);

  return (
    <EventWorkspaceShell activeStage="PLANNING" eventId={eventId}>
      {({ blueprint }) => {
        const services = (apiServices ?? []).map(toDisplayService);

        return (
          <div className="space-y-5">
            <div className="flex flex-wrap items-start justify-between gap-4">
              <div>
                <p className="font-mono text-xs font-semibold uppercase tracking-wide text-muted-foreground">
                  {eventId} / Planning
                </p>
                <h1 className="mt-1 text-2xl font-semibold text-foreground">
                  Services · Blueprint Builder
                </h1>
                <p className="mt-1 text-sm text-muted-foreground">
                  {services.length} of ~{blueprint.targetServices} services
                  defined across {timingColumns.length} timing classes.
                </p>
              </div>
              <Link href={`/events/${eventId}/planning/services/new`}>
                <Button variant="primary">
                  <Icon name="Plus" size={16} />
                  Add service
                </Button>
              </Link>
            </div>

            {isLoading && (
              <p className="py-8 text-center text-sm text-muted-foreground">
                Loading services…
              </p>
            )}

            {isError && (
              <p className="py-8 text-center text-sm text-danger">
                Failed to load services. Please try again.
              </p>
            )}

            {!isLoading && !isError && (
              <section
                aria-label="Service timing groups"
                className="grid gap-4 xl:grid-cols-4"
              >
                {timingColumns.map((timing) => {
                  const tone = timingTone[timing];
                  const columnServices = services.filter(
                    (s) => s.timing === timing,
                  );
                  const confirmed = columnServices.filter(
                    (s) => s.status === "CONFIRMED",
                  ).length;
                  const assigned = columnServices.filter(
                    (s) => s.status === "ASSIGNED",
                  ).length;
                  const awaitingProvider = columnServices.filter(
                    (s) =>
                      s.status === "NOT_ASSIGNED" &&
                      (s.providerId || s.provider),
                  ).length;
                  const needsProvider = columnServices.filter(
                    (s) =>
                      s.status === "NOT_ASSIGNED" &&
                      !s.providerId &&
                      !s.provider,
                  ).length;
                  const blocked = columnServices.filter(
                    (s) => s.status === "BLOCKED",
                  ).length;

                  return (
                    <Card
                      className={cn("rounded-lg p-4 h-fit bg-card", tone.shell)}
                      key={timing}
                    >
                      <header className="border-b border-current/15 pb-4">
                        <div className="flex items-start justify-between gap-4">
                          <div>
                            <p
                              className={cn(
                                "font-mono text-xs font-semibold",
                                tone.accent,
                              )}
                            >
                              {timing.replace("_", " ")}
                            </p>
                            <h2 className="mt-1 text-lg font-semibold text-foreground">
                              {timingLabels[timing]}
                            </h2>
                          </div>
                          <div className="text-right">
                            <p className="font-serif text-4xl leading-none">
                              {columnServices.length}
                            </p>
                            <p className="text-xs uppercase tracking-wide text-muted-foreground">
                              services
                            </p>
                          </div>
                        </div>
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {confirmed ? (
                            <Badge variant="success">{confirmed} confirmed</Badge>
                          ) : null}
                          {assigned ? (
                            <Badge variant="info">
                              {assigned} provider accepted
                            </Badge>
                          ) : null}
                          {awaitingProvider ? (
                            <Badge variant="warning">
                              {awaitingProvider} awaiting response
                            </Badge>
                          ) : null}
                          {needsProvider ? (
                            <Badge variant="outline">
                              {needsProvider} provider needed
                            </Badge>
                          ) : null}
                          {blocked ? (
                            <Badge variant="danger">{blocked} blocked</Badge>
                          ) : null}
                        </div>
                      </header>
                      <div className="mt-4 grid gap-3">
                        {columnServices.map((service) => (
                          <Link
                            href={`/events/${eventId}/planning/services/${service.id}`}
                            key={service.id}
                          >
                            <Card
                              className={cn(
                                "rounded-lg border py-0 shadow-sm transition-colors hover:bg-muted/50",
                                service.status === "BLOCKED" &&
                                  "border-danger-100 bg-danger-50",
                                !service.providerId &&
                                  !service.provider &&
                                  service.status === "NOT_ASSIGNED" &&
                                  "border-dashed",
                              )}
                            >
                              <CardContent className="p-4">
                                <div className="flex items-start justify-between gap-3">
                                  <div className="min-w-0">
                                    <h3 className="text-sm font-semibold leading-snug text-foreground">
                                      {service.name}
                                    </h3>
                                    <p className="mt-1 font-mono text-[0.68rem] uppercase text-muted-foreground">
                                      {service.id} / {service.code}
                                    </p>
                                  </div>
                                  <Badge
                                    className="gap-1.5 px-2.5 py-1"
                                    variant={
                                      serviceDisplayToneVariant[
                                        service.display.tone
                                      ]
                                    }
                                  >
                                    <Icon
                                      className="fill-current"
                                      name="Circle"
                                      size={8}
                                    />
                                    {service.display.label}
                                  </Badge>
                                </div>
                                <p className="mt-2 text-xs text-muted-foreground">
                                  {service.display.summary}
                                </p>
                                <div className="mt-3 flex items-center justify-between gap-3 text-xs text-muted-foreground">
                                  {service.provider ? (
                                    <span className="flex items-center gap-1.5">
                                      <Icon name="People" size={14} />
                                      <span>{service.provider}</span>
                                    </span>
                                  ) : (
                                    <span className="italic">No provider</span>
                                  )}
                                  <span className="font-mono">
                                    {service.budget === null
                                      ? "Budget TBD"
                                      : formatCurrency(service.budget)}
                                  </span>
                                </div>
                              </CardContent>
                            </Card>
                          </Link>
                        ))}
                        <Button className="border-dashed" variant="outline" asChild>
                          <Link
                            href={`/events/${eventId}/planning/services/new?timing=${timing}`}
                          >
                            <Icon name="Plus" size={16} />
                            Add {timingLabels[timing].toLowerCase()} service
                          </Link>
                        </Button>
                      </div>
                    </Card>
                  );
                })}
              </section>
            )}
          </div>
        );
      }}
    </EventWorkspaceShell>
  );
}
