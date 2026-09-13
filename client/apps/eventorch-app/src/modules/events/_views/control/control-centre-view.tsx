"use client";


import { cn } from "@eventorch/ui/lib/utils";
import { Badge } from "@eventorch/ui/components/badge";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { formatCurrency } from "@eventorch/ui/lib/utils";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useControlCentre } from "../../hooks/use-planner-event";
import type { ControlExceptionDto } from "../../types/control";
import { DesignShell } from "../dashboards/shared/design-shell";

function exceptionHref(
  eventId: string,
  exception: ControlExceptionDto,
): string {
  if (exception.route) return exception.route;
  if (exception.serviceId)
    return `/events/${eventId}/coordination/services/${exception.serviceId}`;
  if (exception.entityType === "TASK") return `/events/${eventId}/my-work`;
  if (exception.entityType === "APPROVAL")
    return `/events/${eventId}/control/approvals`;
  if (exception.entityType === "BUDGET")
    return `/events/${eventId}/budget`;
  return `/events/${eventId}/control/centre`;
}

const TYPE_LABELS: Record<string, string> = {
  OVERDUE_TASK: "Overdue task",
  BLOCKED_TASK: "Blocked task",
  SERVICE_AT_RISK: "Service at risk",
  APPROVAL_OVERDUE: "Approval overdue",
  APPROVAL_EXPIRED: "Approval expired",
  BUDGET_VARIANCE: "Budget variance",
  OVERDUE_DELIVERABLE: "Overdue deliverable",
  PACKAGE_BLOCKED: "Package blocked",
  SCOPE_CHANGE: "Scope change",
  SCHEDULE_CHANGE: "Schedule change",
  COST_CHANGE: "Cost change",
  OWNERSHIP_CHANGE: "Owner change",
};

function ExceptionRow({
  eventId,
  exception,
}: {
  readonly eventId: string;
  readonly exception: ControlExceptionDto;
}) {
  const critical = exception.severity === "CRITICAL";
  return (
    <li>
      <Link
        className="flex items-start gap-3 rounded-lg border border-border bg-surface px-4 py-3 transition-colors hover:bg-surface-subtle"
        href={exceptionHref(eventId, exception)}
      >
        <span
          aria-hidden
          className={cn("mt-1.5 size-2 shrink-0 rounded-full", critical ? "bg-danger" : "bg-warning")}
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <Badge
              className="px-2 py-0.5"
              variant={critical ? "dangerOutline" : "warningOutline"}
            >
              {TYPE_LABELS[exception.type] ?? exception.type}
            </Badge>
            {exception.dueDate ? (
              <span className="font-mono text-xs text-foreground-muted">
                due {exception.dueDate}
              </span>
            ) : null}
            {exception.reapprovalRequired ? (
              <Badge className="px-2 py-0.5" variant="neutralOutline">
                Reapproval required
              </Badge>
            ) : null}
          </span>
          <span className="mt-1.5 block text-sm font-semibold text-foreground">
            {exception.title}
          </span>
          {exception.detail ? (
            <span className="mt-0.5 block text-xs leading-relaxed text-foreground-muted">
              {exception.detail}
            </span>
          ) : null}
        </span>
        <Icon
          className="mt-1 shrink-0 text-foreground-muted"
          name="ArrowRight2"
          size={14}
        />
      </Link>
    </li>
  );
}

/**
 * Control Centre: the exceptions-only surface for a baselined plan —
 * overdue and blocked work, at-risk services, stalled approvals, and budget
 * overcommitment, each linking to the page where it is resolved.
 */
export function ControlCentreView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const centre = useControlCentre(eventId);
  const exceptions = centre.data?.exceptions ?? [];
  const financials = centre.data?.financials;
  const baseline = centre.data?.baseline;

  return (
    <DesignShell active="control">
      <div className="animate-[eo-fade-in_180ms_ease-out]">
        <div className="border-b border-border px-4 pb-6 pt-6 sm:px-6 lg:px-10 lg:pb-6 lg:pt-8">
          <PageHeader
            eyebrow="Control · Centre"
            title="Control Centre"
            description="Exceptions only. Anything on baseline stays out of this list."
          />
          {baseline ? (
            <p className="m-0 mt-3 text-xs text-foreground-muted">
              Baseline v{baseline.version} approved by {baseline.approverName}{" "}
              on {new Date(baseline.approvedAt).toLocaleString()}.
              {baseline.acceptedExceptionCount > 0
                ? ` Accepted exceptions: ${baseline.acceptedExceptionCount}.`
                : null}
            </p>
          ) : null}
        </div>
        <div className="px-4 pb-10 pt-5 sm:px-6 lg:px-10 lg:pb-14 lg:pt-6">
          <div className="mb-5 flex flex-wrap gap-3">
            <div className="rounded-lg border border-border bg-surface px-4 py-3">
              <p className="m-0 text-xs text-foreground-muted">
                Critical
              </p>
              <p className="m-0 mt-1 font-mono text-2xl text-foreground">
                {centre.data?.criticalCount ?? "—"}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface px-4 py-3">
              <p className="m-0 text-xs text-foreground-muted">
                Warnings
              </p>
              <p className="m-0 mt-1 font-mono text-2xl text-foreground">
                {centre.data?.warningCount ?? "—"}
              </p>
            </div>
            {financials?.variance != null ? (
              <div className="rounded-lg border border-border bg-surface px-4 py-3">
                <p className="m-0 text-xs text-foreground-muted">
                  Budget variance
                </p>
                <p
                  className={cn("m-0 mt-1 font-mono text-2xl", Number(financials.variance) > 0 ? "text-danger" : "text-foreground")}
                >
                  {formatCurrency(
                    Number(financials.variance),
                    financials.currency ?? "USD",
                  )}
                </p>
              </div>
            ) : null}
          </div>

          {centre.isLoading ? (
            <div className="rounded-xl border border-border bg-surface p-6 text-sm text-foreground-muted">
              Evaluating exceptions…
            </div>
          ) : centre.isError ? (
            <div className="rounded-xl border border-border bg-surface p-6 text-sm text-danger">
              Unable to load the control centre. Refresh to retry.
            </div>
          ) : exceptions.length === 0 ? (
            <div className="rounded-xl border border-border bg-surface p-8 text-center">
              <Icon className="mx-auto text-success" name="TickCircle" size={22} />
              <p className="m-0 mt-3 text-sm font-semibold text-foreground">
                No exceptions
              </p>
              <p className="m-0 mt-1 text-sm text-foreground-muted">
                Work is on schedule, nothing is blocked, and spending is within
                the baseline.
              </p>
            </div>
          ) : (
            <ul className="m-0 grid list-none gap-2.5 p-0">
              {exceptions.map((exception, index) => (
                <ExceptionRow
                  eventId={eventId!}
                  exception={exception}
                  key={`${exception.type}-${exception.entityId ?? index}`}
                />
              ))}
            </ul>
          )}
        </div>
      </div>
    </DesignShell>
  );
}
