"use client";

import type {
  EventorchCapability,
  EventorchService,
} from "@/features/event-workspace/types/design-types";
import { Icon } from "@eventorch/icons";
import {
  DisclosureGroup,
  DisclosureContent,
  DisclosureItem,
  DisclosureTrigger,
} from "@eventorch/ui/components/disclosure-group";
import Link from "next/link";

interface CapabilityBoardProps {
  readonly capabilities: readonly EventorchCapability[];
  readonly services: readonly EventorchService[];
  readonly servicesHref?: string;
}

/** Translates provenance into a short label planners can scan. */
function taskSourceLabel(sourceType: string | null): string {
  if (sourceType === "EXPLICIT") return "From Concept";
  if (sourceType === "CONDITIONAL") return "Conditional";
  if (sourceType === "PLANNER_ADDED") return "Planner added";
  return "Suggested";
}

/**
 * The Master Plan's delivery board: one section per capability, each showing
 * its services and its tasks as two independent lists.
 *
 * This replaces `WorkstreamResponsibilityBoard`. The difference is structural,
 * not cosmetic — the old board nested everything under a lane the planner
 * created, named, and assigned a lead to. A capability is a fixed heading, so
 * there is nothing here to create or edit: the sections always exist, and what
 * changes is what the budget and the catalog put inside them.
 *
 * Services and tasks render side by side rather than one inside the other,
 * because they are siblings. A service is bought from a provider and carries a
 * budget line; a task is the event team's own work and carries no money.
 */
export function CapabilityBoard({
  capabilities,
  services,
  servicesHref,
}: CapabilityBoardProps) {
  const taskCount = capabilities.reduce(
    (total, capability) => total + capability.tasks.length,
    0,
  );
  const serviceCount = capabilities.reduce(
    (total, capability) => total + capability.services,
    0,
  );

  return (
    <div
      className="mt-4 rounded-lg border border-border bg-surface"
      data-tour="capabilities"
    >
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-border px-4 py-3">
        <div className="flex flex-wrap items-center gap-x-5 gap-y-1 text-xs text-foreground-muted">
          <span>
            <strong className="font-semibold text-foreground">
              {capabilities.length}
            </strong>{" "}
            capabilities
          </span>
          <span>
            <strong className="font-semibold text-foreground">
              {serviceCount}
            </strong>{" "}
            external services
          </span>
          <span>
            <strong className="font-semibold text-foreground">
              {taskCount}
            </strong>{" "}
            internal tasks
          </span>
        </div>
      </div>

      {capabilities.length === 0 ? (
        <div className="px-4 py-12 text-center">
          <p className="text-sm font-medium text-foreground">
            Nothing planned yet
          </p>
          <p className="mt-1 text-sm text-foreground-muted">
            Generate the Master Plan from the approved Concept and its imported
            budget.
          </p>
        </div>
      ) : (
        <DisclosureGroup
          className="flex w-full flex-col gap-3 p-4"
          type="multiple"
          defaultValue={capabilities.slice(0, 2).map((item) => item.id)}
        >
          {capabilities.map((capability) => {
            const capabilityServices = services.filter((service) =>
              capability.serviceIds.includes(service.id),
            );

            return (
              <DisclosureItem
                className="overflow-hidden rounded-lg border border-border bg-surface  last:border-border"
                key={capability.id}
                value={capability.id}
              >
                <DisclosureTrigger className="px-4 hover:no-underline">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-1">
                      <span className="text-base font-semibold text-foreground">
                        {capability.name}
                      </span>
                      <span className="text-xs font-normal text-foreground-muted">
                        {capability.services} external service
                        {capability.services === 1 ? "" : "s"}
                      </span>
                      <span className="text-xs font-normal text-foreground-muted">
                        {capability.tasks.length} internal task
                        {capability.tasks.length === 1 ? "" : "s"}
                      </span>
                    </div>
                    {capability.description ? (
                      <p className="mt-1 line-clamp-2 max-w-4xl whitespace-normal text-xs font-normal leading-relaxed text-foreground-muted">
                        {capability.description}
                      </p>
                    ) : null}
                  </div>
                  <div className="hidden shrink-0 text-right md:block">
                    <p className="text-xs font-medium text-foreground">
                      {capability.services > 0
                        ? `${capability.progress}% ready`
                        : "Task-only"}
                    </p>
                  </div>
                </DisclosureTrigger>

                <DisclosureContent className="bg-surface-subtle px-4 pb-4">
                  {/* Two independent lists, side by side on wide screens. The
                      layout is the sibling rule made visible: neither column
                      contains the other. */}
                  <div className="grid gap-6 pt-3 lg:grid-cols-2">
                    <section>
                      <h4 className="m-0 text-xs font-semibold text-foreground-muted">
                        Services
                      </h4>
                      {capabilityServices.length > 0 ? (
                        <ul className="mt-2 list-none space-y-2 p-0">
                          {capabilityServices.map((service) => (
                            <li
                              className="rounded-md border border-border bg-surface px-3 py-2"
                              key={service.id}
                            >
                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <p className="m-0 text-sm font-medium text-foreground">
                                  {service.name}
                                </p>
                                <span className="text-xs text-foreground-muted">
                                  {service.readiness}% ready
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-foreground-muted">
                                {service.provider}
                              </p>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-sm text-foreground-muted">
                          {/* Not an error state: this is the whole shape of
                              Team & Delivery, whose work is the team's own. */}
                          Nothing is bought under this capability.
                        </p>
                      )}
                      {servicesHref && capability.services > 0 ? (
                        <div className="mt-3">
                          <Link
                            className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline"
                            href={`${servicesHref}?capability=${encodeURIComponent(capability.capability)}`}
                          >
                            View in Services
                            <Icon name="ArrowRight" size={12} />
                          </Link>
                        </div>
                      ) : null}
                    </section>

                    <section>
                      <h4 className="m-0 text-xs font-semibold text-foreground-muted">
                        Tasks
                      </h4>
                      {capability.tasks.length > 0 ? (
                        <ul className="mt-2 list-none space-y-2 p-0">
                          {capability.tasks.map((task) => (
                            <li
                              className="rounded-md border border-border bg-surface px-3 py-2"
                              key={task.id}
                            >
                              <div className="flex flex-wrap items-center gap-2">
                                <p className="m-0 text-sm font-medium text-foreground">
                                  {task.title}
                                </p>
                                <span className="rounded-full border border-border px-2 py-0.5 text-xs font-light text-foreground-muted">
                                  {task.status.toLowerCase()}
                                </span>
                                <span className="text-xs text-foreground-muted">
                                  {taskSourceLabel(task.sourceType)}
                                </span>
                              </div>
                              <p className="mt-0.5 text-xs text-foreground-muted">
                                {task.assignedMember?.name ??
                                  task.suggestedOwnerRole ??
                                  "Not assigned"}
                              </p>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="mt-2 text-sm text-foreground-muted">
                          No internal tasks under this capability.
                        </p>
                      )}
                    </section>
                  </div>
                </DisclosureContent>
              </DisclosureItem>
            );
          })}
        </DisclosureGroup>
      )}
    </div>
  );
}
