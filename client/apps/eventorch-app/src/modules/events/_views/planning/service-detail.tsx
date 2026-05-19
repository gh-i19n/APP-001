"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@eventorch/ui/components/alert-dialog";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { EventWorkspaceShell } from "../../components/event-workspace-shell";
import {
  useServiceDetail,
  useServicesByEvent,
  useDeleteServiceMutation,
} from "../../hooks/use-planning-services";
import { useDependenciesByEvent } from "../../hooks/use-planning-dependencies";
import { serviceDisplayToneVariant } from "../../lib/service-display";
import { timingLabels } from "../orchestration-dashboard/data";
import { formatCurrency } from "../orchestration-dashboard/helpers";
import type { ServiceApiItem } from "../../services/services.service";
import Link from "next/link";
import { useParams, useRouter, notFound } from "next/navigation";

function resolveServiceName(services: ServiceApiItem[], id: string): string {
  return services.find((s) => s.id === id)?.name ?? id;
}

export function ServiceDetailView() {
  const params = useParams<{ eventId: string; serviceId: string }>();
  const router = useRouter();
  const eventId = params.eventId;
  const serviceId = params.serviceId;

  const {
    data: service,
    isLoading,
    isError,
  } = useServiceDetail(eventId, serviceId);
  const { data: dependencies } = useDependenciesByEvent(eventId);
  const { data: allServices } = useServicesByEvent(eventId);
  const deleteService = useDeleteServiceMutation();

  if (isError && !deleteService.isSuccess) {
    notFound();
  }

  if (isLoading || !service) {
    return (
      <EventWorkspaceShell activeStage="PLANNING" eventId={eventId}>
        {() => (
          <div className="mx-auto max-w-4xl space-y-5">
            <p className="py-8 text-center text-sm text-muted-foreground">
              Loading service…
            </p>
          </div>
        )}
      </EventWorkspaceShell>
    );
  }

  const serviceDeps = (dependencies ?? []).filter(
    (d) =>
      d.upstreamServiceId === serviceId || d.downstreamServiceId === serviceId,
  );

  return (
    <EventWorkspaceShell activeStage="PLANNING" eventId={eventId}>
      {() => (
        <div className="mx-auto max-w-4xl space-y-5">
          <nav className="flex items-center gap-2 text-sm text-muted-foreground">
            <Link
              className="hover:text-foreground"
              href={`/events/${eventId}/planning`}
            >
              Planning
            </Link>
            <Icon name="ChevronRight" size={14} />
            <Link
              className="hover:text-foreground"
              href={`/events/${eventId}/planning/services`}
            >
              Services
            </Link>
            <Icon name="ChevronRight" size={14} />
            <span className="text-foreground">{service.name}</span>
          </nav>

          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-semibold text-foreground">
                {service.name}
              </h1>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <Badge variant="outline">{service.code}</Badge>
                <Badge variant="info">{timingLabels[service.timing]}</Badge>
                <Badge
                  className="gap-1.5 px-2.5 py-1"
                  variant={serviceDisplayToneVariant[service.display.tone]}
                >
                  <Icon className="fill-current" name="Circle" size={8} />
                  {service.display.label}
                </Badge>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <Link
                href={`/events/${eventId}/planning/services/${serviceId}/edit`}
              >
                <Button size="sm" variant="outline">
                  <Icon name="Pencil" size={14} />
                  Edit
                </Button>
              </Link>
              <AlertDialog>
                <AlertDialogTrigger asChild>
                  <Button size="sm" variant="outline">
                    <Icon name="Trash" size={14} />
                    Delete
                  </Button>
                </AlertDialogTrigger>
                <AlertDialogContent>
                  <AlertDialogHeader>
                    <AlertDialogTitle>Delete service</AlertDialogTitle>
                    <AlertDialogDescription>
                      Are you sure you want to delete &ldquo;{service.name}
                      &rdquo;? This action cannot be undone. Any dependencies
                      linked to this service will also be removed.
                    </AlertDialogDescription>
                  </AlertDialogHeader>
                  <AlertDialogFooter>
                    <AlertDialogCancel>Cancel</AlertDialogCancel>
                    <AlertDialogAction
                      disabled={deleteService.isPending}
                      onClick={() =>
                        deleteService.mutate(
                          { eventId, serviceId },
                          {
                            onSuccess: () =>
                              router.push(
                                `/events/${eventId}/planning/services`,
                              ),
                          },
                        )
                      }
                    >
                      {deleteService.isPending ? "Deleting…" : "Delete"}
                    </AlertDialogAction>
                  </AlertDialogFooter>
                </AlertDialogContent>
              </AlertDialog>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-3">
            <Card className="rounded-lg border py-0 shadow-sm">
              <CardContent className="p-4">
                <p className="text-xs font-semibold uppercase text-muted-foreground">
                  Provider
                </p>
                <p className="mt-1 text-sm text-foreground">
                  {service.providerName ?? "No provider"}
                </p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {service.display.summary}
                </p>
                <p className="mt-2 text-xs font-medium text-foreground">
                  {service.display.action}
                </p>
              </CardContent>
            </Card>
            <Card className="rounded-lg border py-0 shadow-sm">
              <CardContent className="p-4">
                <p className="text-xs font-semibold uppercase text-muted-foreground">
                  Budget
                </p>
                <p className="mt-1 text-sm text-foreground">
                  {service.budgetPlanned == null
                    ? "Not set"
                    : formatCurrency(service.budgetPlanned)}
                </p>
              </CardContent>
            </Card>
            <Card className="rounded-lg border py-0 shadow-sm">
              <CardContent className="p-4">
                <p className="text-xs font-semibold uppercase text-muted-foreground">
                  Schedule
                </p>
                <p className="mt-1 text-sm text-foreground">
                  {service.scheduleStart
                    ? new Date(service.scheduleStart).toLocaleDateString(
                        "en-US",
                        { month: "short", day: "numeric" },
                      )
                    : "TBD"}
                  {service.scheduleEnd
                    ? ` → ${new Date(service.scheduleEnd).toLocaleDateString("en-US", { month: "short", day: "numeric" })}`
                    : ""}
                </p>
              </CardContent>
            </Card>
          </div>

          <Card className="rounded-lg border py-0 shadow-sm">
            <CardContent className="p-4">
              <h2 className="mb-3 text-sm font-semibold text-foreground">
                Deliverables ({(service.deliverables ?? []).length})
              </h2>
              {(service.deliverables ?? []).length > 0 ? (
                <div className="grid gap-2">
                  {service.deliverables!.map((d) => (
                    <div
                      className="flex items-center gap-2 rounded border border-border px-3 py-2 text-sm"
                      key={d.id}
                    >
                      <span
                        className={
                          d.status === "COMPLETED"
                            ? "text-success"
                            : d.status === "BLOCKED"
                              ? "text-danger"
                              : "text-muted-foreground"
                        }
                      >
                        {d.status === "COMPLETED"
                          ? "✓"
                          : d.status === "IN_PROGRESS"
                            ? "◉"
                            : "○"}
                      </span>
                      <span className="flex-1">{d.description}</span>
                      {d.dueDate ? (
                        <span className="text-xs text-muted-foreground">
                          Due{" "}
                          {new Date(d.dueDate).toLocaleDateString("en-US", {
                            month: "short",
                            day: "numeric",
                          })}
                        </span>
                      ) : null}
                    </div>
                  ))}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No deliverables defined.
                </p>
              )}
            </CardContent>
          </Card>

          <Card className="rounded-lg border py-0 shadow-sm">
            <CardContent className="p-4">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-sm font-semibold text-foreground">
                  Dependencies ({serviceDeps.length})
                </h2>
                <Link href={`/events/${eventId}/planning/dependencies`}>
                  <Button size="sm" variant="outline">
                    View all
                  </Button>
                </Link>
              </div>
              {serviceDeps.length > 0 ? (
                <div className="grid gap-2">
                  {serviceDeps.map((dep) => {
                    const isUpstream = dep.upstreamServiceId === serviceId;
                    const otherId = isUpstream
                      ? dep.downstreamServiceId
                      : dep.upstreamServiceId;
                    const otherName = resolveServiceName(
                      allServices ?? [],
                      otherId,
                    );
                    return (
                      <div
                        className="flex items-center gap-2 rounded border border-border px-3 py-2 text-sm"
                        key={dep.id}
                      >
                        <Badge variant={dep.isBlocking ? "danger" : "outline"}>
                          {dep.dependencyType}
                        </Badge>
                        {isUpstream ? (
                          <>
                            <span>This →</span>
                            <Link
                              href={`/events/${eventId}/planning/services/${otherId}`}
                              className="font-medium hover:underline"
                            >
                              {otherName}
                            </Link>
                          </>
                        ) : (
                          <>
                            <Link
                              href={`/events/${eventId}/planning/services/${otherId}`}
                              className="font-medium hover:underline"
                            >
                              {otherName}
                            </Link>
                            <span>→ This</span>
                          </>
                        )}
                        {dep.isBlocking ? (
                          <Badge className="ml-auto" variant="danger">
                            Blocking
                          </Badge>
                        ) : null}
                        {dep.lagDays > 0 ? (
                          <span className="ml-auto text-xs text-muted-foreground">
                            +{dep.lagDays}d lag
                          </span>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              ) : (
                <p className="text-sm text-muted-foreground">
                  No dependencies wired.
                </p>
              )}
            </CardContent>
          </Card>

          {service.notes ? (
            <Card className="rounded-lg border py-0 shadow-sm">
              <CardContent className="p-4">
                <h2 className="mb-2 text-sm font-semibold text-foreground">
                  Notes
                </h2>
                <p className="text-sm text-muted-foreground">{service.notes}</p>
              </CardContent>
            </Card>
          ) : null}
        </div>
      )}
    </EventWorkspaceShell>
  );
}
