"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { EventorchData } from "./design-types";

function checklistHref(code: string, eventId: string): string {
  switch (code) {
    case "CRITICAL_SERVICES_SCOPED":
    case "SERVICES_DEFINED":
    case "WORKSTREAMS_SERVICED":
    case "PLANNING_PROGRESS_THRESHOLD":
      return `/events/${eventId}/planning/services`;
    case "DEPENDENCY_GRAPH_VALID":
    case "DEPENDENCY_REASONS_COMPLETE":
      return `/events/${eventId}/coordination`;
    case "SEVERE_RISKS_MITIGATED":
      return `/events/${eventId}/planning/risks`;
    default:
      return `/events/${eventId}/planning`;
  }
}

export function PlanChecklistRail({ data }: { readonly data: EventorchData }) {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId = typeof params.eventId === "string" ? params.eventId : "";
  const items = data.definitionOfDone.items;
  const completed = items.filter((item) => item.complete).length;
  const progress =
    items.length === 0 ? 100 : Math.round((completed / items.length) * 100);

  return (
    <aside className="sticky top-[106px] max-h-[calc(100dvh-106px)] overflow-y-auto border-r border-rule bg-paper px-5 py-7 pb-10">
      <div className="mb-5">
        <p className="m-0 text-xs font-medium uppercase tracking-[0.14em] text-ink-4">
          Plan checklist
        </p>
        <div className="mt-3 rounded-lg border border-rule bg-eo-card p-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <p className="m-0 text-sm font-semibold text-ink">
                {data.definitionOfDone.canApprove
                  ? "Ready to approve"
                  : "Planning in progress"}
              </p>
              <p className="mt-1 mb-0 text-xs text-ink-4">
                {completed} of {items.length} checks complete
              </p>
            </div>
            <span className="font-mono text-base font-medium text-ink">
              {progress}%
            </span>
          </div>
          <div className="mt-3 h-1.5 overflow-hidden rounded-full bg-rule">
            <span
              className={`block h-full rounded-full ${
                data.definitionOfDone.canApprove ? "bg-ok" : "bg-accent"
              }`}
              style={{ width: `${progress}%` }}
            />
          </div>
        </div>
      </div>

      <div className="flex flex-col gap-2">
        {items.map((item) => (
          <Link
            key={item.code}
            href={checklistHref(item.code, eventId)}
            className={`group flex items-start gap-3 rounded-lg border p-3 no-underline transition-colors ${
              item.complete
                ? "border-rule bg-eo-card hover:border-ok/30"
                : "border-warn/20 bg-warn-tint/15 hover:border-warn/40 hover:bg-warn-tint/30"
            }`}
          >
            <span
              className={`mt-0.5 grid size-5 shrink-0 place-items-center rounded-full ${
                item.complete ? "bg-ok-tint text-ok" : "bg-warn-tint text-warn"
              }`}
            >
              <Icon name={item.complete ? "Check" : "Clock"} size={12} />
            </span>
            <span className="min-w-0 flex-1">
              <span className="block text-sm font-medium leading-snug text-ink">
                {item.label}
              </span>
              <span className="mt-1 block text-xs leading-[1.4] text-ink-4">
                {item.detail}
              </span>
            </span>
            <Icon
              name="ChevronRight"
              size={12}
              className="mt-1 shrink-0 text-ink-5 transition-colors group-hover:text-accent"
            />
          </Link>
        ))}
      </div>
    </aside>
  );
}
