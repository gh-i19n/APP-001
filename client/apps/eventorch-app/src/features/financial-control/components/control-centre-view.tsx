"use client";

import { DesignShell } from "@/features/event-workspace/components/design-shell";
import {
  useControlCentre,
  useEventAuthorization,
} from "@/features/event-workspace/hooks/use-planner-event";
import { canEventAction } from "@eventorch/api/access/event-authorization";
import type {
  ControlCentreDto,
  ControlExceptionDto,
} from "@eventorch/api/contracts/control";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { EmptyState } from "@eventorch/ui/components/empty-state";
import { InlineNotice } from "@eventorch/ui/components/inline-notice";
import { PageContainer } from "@eventorch/ui/components/page-container";
import { PageHeader } from "@eventorch/ui/components/page-header";
import { cn, formatCurrency } from "@eventorch/ui/lib/utils";
import {
  formatViewerCalendarDate,
  formatViewerDateTime,
} from "@eventorch/ui/lib/utils/date-time";
import { useViewerDateTimeContext } from "@eventorch/ui/lib/utils/viewer-time-provider";
import { StatusPill } from "@eventorch/ui/components/status-pill";
import { ContentPanel, ContentPanelBody } from "@eventorch/ui/components/content-panel";
import Link from "next/link";
import { useParams } from "next/navigation";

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
  if (exception.entityType === "BUDGET") return `/events/${eventId}/budget`;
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
  SUPPLIER_RFP_OVERDUE: "Supplier appointment overdue",
};

function displayDate(
  value: string,
  viewerTime: ReturnType<typeof useViewerDateTimeContext>,
): string {
  return (
    formatViewerCalendarDate(
      value,
      {
        day: "numeric",
        month: "short",
        year: "numeric",
      },
      viewerTime,
    ) ?? value
  );
}

function ExceptionRow({
  eventId,
  exception,
}: {
  readonly eventId: string;
  readonly exception: ControlExceptionDto;
}) {
  const viewerTime = useViewerDateTimeContext();
  const critical = exception.severity === "CRITICAL";
  return (
    <li>
      <Link
        className="flex items-start gap-3 rounded-lg border border-border bg-surface px-4 py-3 transition-colors hover:bg-surface-subtle"
        href={exceptionHref(eventId, exception)}
      >
        <span
          aria-hidden
          className={cn(
            "mt-1.5 size-2 shrink-0 rounded-full",
            critical ? "bg-danger" : "bg-warning",
          )}
        />
        <span className="min-w-0 flex-1">
          <span className="flex flex-wrap items-center gap-2">
            <StatusPill
              className="px-2 py-0.5"
              variant={critical ? "dangerOutline" : "warningOutline"}
            >
              {TYPE_LABELS[exception.type] ?? exception.type}
            </StatusPill>
            {exception.dueDate ? (
              <span className="font-mono text-xs text-foreground-muted">
                due {displayDate(exception.dueDate, viewerTime)}
              </span>
            ) : null}
            {exception.reapprovalRequired ? (
              <StatusPill className="px-2 py-0.5" variant="outline">
                Reapproval required
              </StatusPill>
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
  const authorization = useEventAuthorization(eventId);
  const permitted = canEventAction(
    authorization.data
      ? {
          role: authorization.data.myEventRole,
          permissions: authorization.data.myPermissions,
          actions: authorization.data.myEventActions,
          packageActions: authorization.data.myPackageActions,
          serviceActions: authorization.data.myServiceActions,
        }
      : null,
    "VIEW_CONTROL_CENTRE",
  );

  if (!permitted) {
    return (
      <DesignShell active="control">
        <PageContainer as="section" className="pb-10 pt-6 lg:pb-14 lg:pt-8">
          <PageHeader
            title="Control Centre"
            description="See event-wide delivery decisions and exceptions."
          />
          <EmptyState
            className="mt-6"
            title={
              authorization.isLoading
                ? "Checking your access"
                : authorization.isError
                  ? "Access could not be checked"
                  : "This view is for event delivery leads"
            }
            description={
              authorization.isLoading
                ? "Please wait…"
                : authorization.isError
                  ? "Refresh and try again."
                  : "Your assigned packages and tasks are available in My Work."
            }
            icon={<Icon name="Shield" size={20} />}
            titleAs="h2"
            actions={
              !authorization.isLoading && !authorization.isError ? (
                <ActionButton
                  type="button"
                  href={`/events/${eventId}/my-work`}
                  variant="outline"
                >
                  Open My Work
                </ActionButton>
              ) : undefined
            }
          />
        </PageContainer>
      </DesignShell>
    );
  }

  return <ControlCentreContent eventId={eventId} />;
}

function ControlCentreContent({
  eventId,
}: {
  readonly eventId: string | undefined;
}) {
  const viewerTime = useViewerDateTimeContext();
  const centre = useControlCentre(eventId);
  const exceptions = centre.data?.exceptions ?? [];
  const financials = centre.data?.financials;
  const baseline = centre.data?.baseline;
  const blockedPackageCount = new Set(
    exceptions
      .filter(
        (exception) =>
          exception.type === "PACKAGE_BLOCKED" ||
          (exception.type === "BLOCKED_TASK" &&
            exception.entityType === "PACKAGE_TASK"),
      )
      .map((exception) => exception.serviceId)
      .filter((packageId): packageId is string => Boolean(packageId)),
  ).size;
  const supplierServices = [...(centre.data?.supplierServices ?? [])].sort(
    (left, right) => Number(left.complete) - Number(right.complete),
  );
  const securedSupplierCount = supplierServices.filter(
    (service) => service.complete,
  ).length;
  const outstandingSupplierCount =
    supplierServices.length - securedSupplierCount;
  const supplierPackages = supplierServices.reduce<
    Array<{
      deliveryPackageId: string;
      packageName: string;
      services: Array<ControlCentreDto["supplierServices"][number]>;
    }>
  >((packages, service) => {
    const existingPackage = packages.find(
      (item) => item.deliveryPackageId === service.deliveryPackageId,
    );
    if (existingPackage) {
      existingPackage.services.push(service);
    } else {
      packages.push({
        deliveryPackageId: service.deliveryPackageId,
        packageName: service.packageName,
        services: [service],
      });
    }
    return packages;
  }, []);

  if (centre.data && !baseline) {
    return (
      <DesignShell active="coordination">
        <PageContainer as="section" className="pb-10 pt-6 lg:pb-14 lg:pt-8">
          <PageHeader
            eyebrow="Control · Centre"
            title="Control Centre"
            description="Track delivery against the approved plan after Coordination handover."
          />
          {centre.data.eventTimezoneConfigured ? null : (
            <InlineNotice
              className="mt-4"
              tone="warning"
              title="Event timezone not set"
            >
              Date-based overdue checks and event-start-based automatic
              acceptance cannot be evaluated until this event has a timezone.
            </InlineNotice>
          )}
          <EmptyState
            actions={
              <ActionButton
                type="button"
                href={`/events/${eventId}/coordination/master-plan`}
                variant="outline"
              >
                Open Coordination plan
              </ActionButton>
            }
            className="mt-6"
            description="The delivery baseline has not been approved yet. Finish the Coordination plan to start Control and review delivery exceptions here."
            icon={<Icon name="TaskSquare" size={20} />}
            title="Control has not started"
            titleAs="h2"
          />
        </PageContainer>
      </DesignShell>
    );
  }

  return (
    <DesignShell active="control">
      <PageContainer
        as="section"
        className="animate-[eo-fade-in_180ms_ease-out] pb-10 pt-6 lg:pb-14 lg:pt-8"
      >
        <div className="border-b border-border pb-6 lg:pb-6">
          <PageHeader
            eyebrow="Control · Centre"
            title="Control Centre"
            description="Monitor supplier appointments and material exceptions against the approved delivery plan."
          />
          {centre.data?.eventTimezoneConfigured === false ? (
            <InlineNotice
              className="mt-4"
              tone="warning"
              title="Event timezone not set"
            >
              Date-based overdue checks and event-start-based automatic
              acceptance cannot be evaluated until this event has a timezone.
            </InlineNotice>
          ) : null}
          {baseline ? (
            <p className="m-0 mt-3 text-xs text-foreground-muted">
              Baseline v{baseline.version} approved by {baseline.approverName}{" "}
              on{" "}
              {formatViewerDateTime(
                baseline.approvedAt,
                undefined,
                viewerTime,
              ) ?? "Time unavailable"}
              .
              {baseline.acceptedExceptionCount > 0
                ? ` Accepted exceptions: ${baseline.acceptedExceptionCount}.`
                : null}
            </p>
          ) : null}
        </div>
        <div className="pt-5 lg:pt-6">
          <div className="mb-5 flex flex-wrap gap-3">
            <div className="rounded-lg border border-border bg-surface px-4 py-3">
              <p className="m-0 text-xs text-foreground-muted">
                Blocked packages
              </p>
              <p className="m-0 mt-1 font-mono text-2xl text-foreground">
                {centre.data ? blockedPackageCount : "—"}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface px-4 py-3">
              <p className="m-0 text-xs text-foreground-muted">Critical</p>
              <p className="m-0 mt-1 font-mono text-2xl text-foreground">
                {centre.data?.criticalCount ?? "—"}
              </p>
            </div>
            <div className="rounded-lg border border-border bg-surface px-4 py-3">
              <p className="m-0 text-xs text-foreground-muted">Warnings</p>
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
                  className={cn(
                    "m-0 mt-1 font-mono text-2xl",
                    Number(financials.variance) > 0
                      ? "text-danger"
                      : "text-foreground",
                  )}
                >
                  {formatCurrency(
                    Number(financials.variance),
                    financials.currency ?? "USD",
                  )}
                </p>
              </div>
            ) : null}
            <div className="rounded-lg border border-border bg-surface px-4 py-3">
              <p className="m-0 text-xs text-foreground-muted">
                Suppliers secured
              </p>
              <p className="m-0 mt-1 font-mono text-2xl text-foreground">
                {centre.data
                  ? `${securedSupplierCount}/${supplierServices.length}`
                  : "—"}
              </p>
            </div>
          </div>

          {centre.isLoading ? (
            <div className="rounded-xl border border-border bg-surface p-6 text-sm text-foreground-muted">
              Loading supplier assurance and exceptions…
            </div>
          ) : centre.isError ? (
            <div className="rounded-xl border border-border bg-surface p-6 text-sm text-danger">
              Unable to load the control centre. Refresh to retry.
            </div>
          ) : (
            <>
              <section aria-labelledby="supplier-assurance-heading">
                <div className="mb-3 flex flex-wrap items-end justify-between gap-3">
                  <div>
                    <div className="flex items-center gap-2">
                      <Icon name="Briefcase" size={17} />
                      <h2
                        className="m-0 text-base font-semibold text-foreground"
                        id="supplier-assurance-heading"
                      >
                        Supplier &amp; service assurance
                      </h2>
                    </div>
                    <p className="m-0 mt-1 text-sm text-foreground-muted">
                      Track each external service from RFP preparation through
                      award and financial commitment.
                    </p>
                  </div>
                  <StatusPill
                    variant={
                      outstandingSupplierCount === 0 ? "success" : "warning"
                    }
                  >
                    {outstandingSupplierCount === 0
                      ? "All suppliers secured"
                      : `${outstandingSupplierCount} outstanding`}
                  </StatusPill>
                </div>

                {supplierServices.length === 0 ? (
                  <ContentPanel className="gap-0 p-5 py-5">
                    <p className="m-0 text-sm font-semibold text-foreground">
                      No external supplier services
                    </p>
                    <p className="m-0 mt-1 text-sm text-foreground-muted">
                      This delivery plan has no active services that require an
                      external supplier.
                    </p>
                  </ContentPanel>
                ) : (
                  <div className="grid gap-3">
                    {supplierPackages.map((supplierPackage) => {
                      const packageSecuredCount =
                        supplierPackage.services.filter(
                          (service) => service.complete,
                        ).length;
                      return (
                        <ContentPanel
                          className="gap-0 overflow-hidden p-0 py-0"
                          key={supplierPackage.deliveryPackageId}
                        >
                          <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border bg-surface-subtle px-4 py-3 md:px-5">
                            <p className="m-0 text-sm font-semibold text-foreground">
                              {supplierPackage.packageName}
                            </p>
                            <StatusPill
                              variant={
                                packageSecuredCount ===
                                supplierPackage.services.length
                                  ? "success"
                                  : "outline"
                              }
                            >
                              {packageSecuredCount} of{" "}
                              {supplierPackage.services.length} secured
                            </StatusPill>
                          </div>
                          <ContentPanelBody className="p-0">
                            <ul className="m-0 list-none divide-y divide-border p-0">
                              {supplierPackage.services.map((service) => (
                                <li
                                  className="grid gap-4 px-4 py-4 md:grid-cols-[minmax(0,1fr)_minmax(12rem,auto)_auto] md:items-center md:px-5"
                                  key={service.serviceEngagementId}
                                >
                                  <p className="m-0 min-w-0 truncate text-sm font-semibold text-foreground">
                                    {service.serviceName}
                                  </p>
                                  <div>
                                    <StatusPill
                                      variant={
                                        service.complete
                                          ? "success"
                                          : "warningOutline"
                                      }
                                    >
                                      {service.statusLabel}
                                    </StatusPill>
                                    {service.responseDeadline ? (
                                      <p className="m-0 mt-1.5 text-xs text-foreground-muted">
                                        RFP responses due{" "}
                                        {displayDate(
                                          service.responseDeadline,
                                          viewerTime,
                                        )}
                                      </p>
                                    ) : service.targetDeliveryDate ? (
                                      <p className="m-0 mt-1.5 text-xs text-foreground-muted">
                                        Service required{" "}
                                        {displayDate(
                                          service.targetDeliveryDate,
                                          viewerTime,
                                        )}
                                      </p>
                                    ) : null}
                                  </div>
                                  <ActionButton
                                    type="button"
                                    ariaLabel={`${service.complete ? "View" : "Continue"} supplier workflow for ${service.serviceName}`}
                                    className="w-full md:w-auto"
                                    href={service.route}
                                    icon={<Icon name="ArrowRight2" />}
                                    isRightIconVisible
                                    size="sm"
                                    variant="outline"
                                  >
                                    {service.complete
                                      ? "View supplier record"
                                      : "Continue supplier workflow"}
                                  </ActionButton>
                                </li>
                              ))}
                            </ul>
                          </ContentPanelBody>
                        </ContentPanel>
                      );
                    })}
                  </div>
                )}
              </section>

              <section
                aria-labelledby="control-exceptions-heading"
                className="mt-8"
              >
                <div className="mb-3">
                  <div className="flex items-center gap-2">
                    <Icon name="Danger" size={17} />
                    <h2
                      className="m-0 text-base font-semibold text-foreground"
                      id="control-exceptions-heading"
                    >
                      Exceptions requiring attention
                    </h2>
                  </div>
                  <p className="m-0 mt-1 text-sm text-foreground-muted">
                    Open an exception to resolve it at its source.
                  </p>
                </div>
                {exceptions.length === 0 ? (
                  <div className="rounded-xl border border-border bg-surface p-8 text-center">
                    <Icon
                      className="mx-auto text-success"
                      name="TickCircle"
                      size={22}
                    />
                    <p className="m-0 mt-3 text-sm font-semibold text-foreground">
                      No delivery exceptions
                    </p>
                    <p className="m-0 mt-1 text-sm text-foreground-muted">
                      Work is on schedule, nothing is blocked, and spending is
                      within the baseline.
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
              </section>
            </>
          )}
        </div>
      </PageContainer>
    </DesignShell>
  );
}
