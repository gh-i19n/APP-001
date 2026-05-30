"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Button } from "@eventorch/ui/components/button";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import Link from "next/link";

import type { PlanningServiceNode } from "../../types/corporate-planning";

interface PlanningServiceCardProperties {
  readonly eventId: string;
  readonly service: PlanningServiceNode;
}

function serviceStatusVariant(status: PlanningServiceNode["status"]) {
  if (status === "MISSING" || status === "NEEDS_REVIEW") return "danger";
  if (status === "READY_FOR_COORDINATION" || status === "VALIDATED")
    return "success";
  if (status === "CONFIRMED" || status === "REQUIRED" || status === "SCOPED") {
    return "info";
  }
  return "outline";
}

function readinessVariant(readiness: string | null | undefined) {
  if (readiness === "READY" || readiness === "READY_WITH_MINOR_GAPS")
    return "success";
  if (readiness === "PARTIALLY_READY") return "warning";
  if (readiness === "BLOCKED" || readiness === "NOT_READY") return "danger";
  return "outline";
}

function formatEnumLabel(value: string): string {
  const lower = value.toLowerCase().replaceAll("_", " ");
  return lower.charAt(0).toUpperCase() + lower.slice(1);
}

export function PlanningServiceCard({
  eventId,
  service,
}: PlanningServiceCardProperties) {
  const serviceHref = `/events/${eventId}/planning/services/${service.id}`;
  const hasRisk =
    service.riskIfMissing !== null && service.riskIfMissing.length > 0;
  const ownerRole = service.owner?.ownerRole ?? service.suggestedOwnerRole;
  const providerLabel =
    service.provider?.providerKnown === true
      ? (service.provider.providerName ??
        formatEnumLabel(service.provider.providerType ?? "UNKNOWN"))
      : "Provider TBD";
  const planningReadiness = service.readiness?.planning ?? "NOT_READY";

  return (
    <Card className="rounded-lg border py-0 shadow-sm transition-colors hover:bg-muted/50">
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <Link className="min-w-0 hover:underline" href={serviceHref}>
            <h3 className="text-sm font-semibold leading-snug text-foreground">
              {service.label}
            </h3>
            <p className="mt-1 font-mono text-[0.6rem] uppercase text-muted-foreground">
              {service.category}
            </p>
          </Link>
          <Badge
            className="shrink-0 gap-1 px-1.5 py-0 text-[0.6rem] normal-case"
            variant={serviceStatusVariant(service.status)}
          >
            <Icon className="fill-current" name="Circle" size={2} />
            {formatEnumLabel(service.status)}
          </Badge>
        </div>

        <Link className="block" href={serviceHref}>
          {service.description ? (
            <p className="mt-2 line-clamp-2 text-xs text-muted-foreground">
              {service.description}
            </p>
          ) : null}
          <div className="mt-3 flex flex-wrap items-center gap-2 text-xs text-muted-foreground">
            {ownerRole ? (
              <span className="inline-flex min-w-0 items-center gap-1.5">
                <Icon name="Profile2User" size={14} />
                <span className="truncate">{ownerRole}</span>
              </span>
            ) : null}
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <Icon name="Buildings" size={14} />
              <span className="truncate">{providerLabel}</span>
            </span>
            {hasRisk ? (
              <span
                aria-label="Risk if missing"
                className="inline-flex shrink-0 items-center text-danger"
                title="Risk if missing"
              >
                <Icon name="AlertTriangle" size={14} />
              </span>
            ) : null}
            <Badge
              className="shrink-0 px-1.5 py-0 text-[0.6rem] normal-case"
              variant={readinessVariant(planningReadiness)}
            >
              {formatEnumLabel(planningReadiness)}
            </Badge>
            <Badge
              className="ml-auto shrink-0 px-1.5 py-0 text-[0.6rem] normal-case"
              variant="outline"
            >
              {service.requirements.length} reqs
            </Badge>
          </div>
        </Link>

        <Button
          asChild
          className="mt-3 w-full justify-center"
          size="sm"
          variant="outline"
        >
          <Link href={serviceHref}>
            Review service
            <Icon name="ChevronRight" size={14} />
          </Link>
        </Button>
      </CardContent>
    </Card>
  );
}
