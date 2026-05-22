"use client";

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
import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { cn } from "@eventorch/ui/lib/utils";
import Link from "next/link";
import { useDeleteServiceMutation } from "../../hooks/use-planning-services";
import { serviceDisplayToneVariant } from "../../lib/service-display";
import { formatCurrency } from "../orchestration-dashboard/helpers";
import type { ServiceDisplay } from "../../services/services.service";
import type { ServiceStatus, ServiceTiming } from "../../types/orchestration";

export interface PlanningServiceCardItem {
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

interface PlanningServiceCardProperties {
  readonly eventId: string;
  readonly service: PlanningServiceCardItem;
}

export function PlanningServiceCard({
  eventId,
  service,
}: PlanningServiceCardProperties) {
  const deleteService = useDeleteServiceMutation();
  const serviceHref = `/events/${eventId}/planning/services/${service.id}`;
  const isProviderMissing =
    !service.providerId &&
    !service.provider &&
    service.status === "NOT_ASSIGNED";

  return (
    <Card
      className={cn(
        "rounded-lg border py-0 shadow-sm transition-colors hover:bg-muted/50",
        service.status === "BLOCKED" && "border-danger-100 bg-danger-50",
        isProviderMissing && "border-dashed",
      )}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <Link className="min-w-0 hover:underline" href={serviceHref}>
            <h3 className="text-sm font-semibold leading-snug text-foreground">
              {service.name}
            </h3>
            <p className="mt-1 font-mono text-[0.68rem] uppercase text-muted-foreground">
              {service.id} / {service.code}
            </p>
          </Link>
          <div className="flex shrink-0 items-start gap-1.5">
            <Badge
              className="gap-1.5 px-2.5 py-1"
              variant={serviceDisplayToneVariant[service.display.tone]}
            >
              <Icon className="fill-current" name="Circle" size={8} />
              {service.display.label}
            </Badge>
            <AlertDialog>
              <AlertDialogTrigger asChild>
                <Button
                  aria-label={`Delete ${service.name}`}
                  disabled={deleteService.isPending}
                  size="icon"
                  title="Delete service"
                  type="button"
                  variant="ghost"
                >
                  <Icon name="Trash" size={14} />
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
                      deleteService.mutate({
                        eventId,
                        serviceId: service.id,
                      })
                    }
                  >
                    {deleteService.isPending ? "Deleting..." : "Delete"}
                  </AlertDialogAction>
                </AlertDialogFooter>
              </AlertDialogContent>
            </AlertDialog>
          </div>
        </div>

        <Link className="block" href={serviceHref}>
          <p className="mt-2 text-xs text-muted-foreground">
            {service.display.summary}
          </p>
          <div className="mt-3 flex items-center justify-between gap-3 text-xs text-muted-foreground">
            {service.provider ? (
              <span className="flex min-w-0 items-center gap-1.5">
                <Icon name="People" size={14} />
                <span className="truncate">{service.provider}</span>
              </span>
            ) : (
              <span className="italic">No provider</span>
            )}
            <span className="shrink-0 font-mono">
              {service.budget === null
                ? "Budget TBD"
                : formatCurrency(service.budget)}
            </span>
          </div>
        </Link>
      </CardContent>
    </Card>
  );
}
