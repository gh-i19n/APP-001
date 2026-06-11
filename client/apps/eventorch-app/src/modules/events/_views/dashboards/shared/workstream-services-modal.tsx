"use client";

import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@eventorch/ui/components/dialog";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { AnyIconName } from "@eventorch/ui/lib/icons/types";

export interface WorkstreamServiceOption {
  readonly slug: string;
  readonly name: string;
  readonly category: string;
  readonly priority: string;
  readonly ownerRole: string;
  readonly riskIfMissing?: string | null;
  readonly active: boolean;
  readonly custom: boolean;
}

interface WorkstreamServicesModalProperties {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly workstreamName: string;
  readonly services: readonly WorkstreamServiceOption[];
  readonly isLoading?: boolean;
  readonly togglingSlug?: string | null;
  readonly onToggle?: (slug: string, currentlyActive: boolean) => void;
  readonly onCreateService?: () => void;
}

function priorityDot(priority: string) {
  if (priority === "CRITICAL") return "bg-risk";
  if (priority === "HIGH") return "bg-warn";
  if (priority === "MEDIUM") return "bg-accent";
  return "bg-ink-4";
}

function priorityLabel(priority: string) {
  if (priority === "CRITICAL") return "Critical";
  if (priority === "HIGH") return "High";
  if (priority === "MEDIUM") return "Medium";
  return "Low";
}

function categoryIcon(category: string): string {
  const c = category.toLowerCase();
  if (c.includes("venue") || c.includes("space") || c.includes("accommodation"))
    return "Buildings";
  if (c.includes("av") || c.includes("tech") || c.includes("production"))
    return "Monitor";
  if (
    c.includes("cater") ||
    c.includes("hospit") ||
    c.includes("transport") ||
    c.includes("logistic")
  )
    return "Briefcase";
  if (
    c.includes("security") ||
    c.includes("access") ||
    c.includes("legal") ||
    c.includes("compliance")
  )
    return "AlertTriangle";
  if (
    c.includes("speaker") ||
    c.includes("registration") ||
    c.includes("delegate")
  )
    return "People";
  if (
    c.includes("communic") ||
    c.includes("market") ||
    c.includes("sustainab") ||
    c.includes("esg")
  )
    return "TrendingUp";
  if (c.includes("brand") || c.includes("signage")) return "Palette";
  if (c.includes("photo") || c.includes("video") || c.includes("media"))
    return "Eye";
  if (
    c.includes("finance") ||
    c.includes("budget") ||
    c.includes("procurement")
  )
    return "WalletMoney";
  if (c.includes("programme") || c.includes("content"))
    return "LayoutDashboard";
  if (c.includes("insurance")) return "FileText";
  if (c.includes("governance") || c.includes("stakeholder")) return "People";
  return "Settings";
}

function humanizeCategory(raw: string) {
  return raw
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

function ServiceTile({
  service,
  isToggling,
  onToggle,
}: {
  readonly service: WorkstreamServiceOption;
  readonly isToggling?: boolean;
  readonly onToggle?: (slug: string, currentlyActive: boolean) => void;
}) {
  const { active, custom } = service;

  // Custom services are always active — clicking removes them.
  // Catalog-inactive services have no toggle state issue: clicking adds them.
  const clickLabel = custom
    ? "Click to remove"
    : active
      ? "Click to deactivate"
      : "Click to activate";

  return (
    <button
      type="button"
      disabled={isToggling}
      onClick={() => onToggle?.(service.slug, active)}
      title={clickLabel}
      aria-pressed={active}
      className={[
        "group relative flex flex-col p-4 text-left aspect-square transition-all duration-150",
        "border-r border-b focus:outline-none focus-visible:ring-2 focus-visible:ring-inset",
        "disabled:cursor-wait",
        active
          ? "bg-accent-tint/20 border-r-accent/20 hover:bg-risk-tint/20 hover:border-r-risk/20 focus-visible:ring-accent/50"
          : "bg-eo-card border-r-rule hover:bg-rule/40 focus-visible:ring-accent/40",
      ].join(" ")}
    >
      {/* Priority bar top edge */}
      <span
        className={`absolute top-0 left-0 right-0 h-0.5 ${priorityDot(service.priority)} ${active ? "opacity-80" : "opacity-30 group-hover:opacity-60"} transition-opacity`}
      />

      {/* Loading overlay */}
      {isToggling ? (
        <span className="absolute inset-0 grid place-items-center bg-paper/70 z-10">
          <span className="w-5 h-5 rounded-full border-2 border-accent border-t-transparent animate-spin" />
        </span>
      ) : null}

      {/* Status indicator — top-right corner */}
      <span
        className={[
          "absolute top-2 right-2 flex items-center justify-center w-5 h-5 rounded-full border transition-all",
          active
            ? "bg-ok/10 border-ok/40 text-ok group-hover:bg-risk/10 group-hover:border-risk/40 group-hover:text-risk"
            : "bg-paper border-rule text-ink-5 group-hover:border-accent/50 group-hover:text-accent",
        ].join(" ")}
      >
        <Icon name={active ? "Check" : "Plus"} size={10} />
        {/* On hover for active tiles, overlay a removal cue via the border/bg color change above */}
      </span>

      {/* Category icon */}
      <span
        className={[
          "shrink-0 grid place-items-center w-8 h-8 rounded-md border transition-colors mb-3",
          active
            ? "bg-accent-tint/30 border-accent/30 text-accent"
            : "bg-paper border-rule text-ink-4 group-hover:text-accent group-hover:border-accent/30",
        ].join(" ")}
      >
        <Icon name={categoryIcon(service.category) as AnyIconName} size={15} />
      </span>

      {/* Service name */}
      <span
        className={`text-xs font-semibold leading-snug line-clamp-2 flex-1 ${active ? "text-ink" : "text-ink-3"}`}
      >
        {service.name}
      </span>

      {/* Category + priority */}
      <div className="mt-2.5 flex flex-col gap-1">
        <span className="text-xs text-ink-4 leading-none truncate">
          {humanizeCategory(service.category)}
        </span>
        <span className="flex items-center gap-1">
          <span
            className={`inline-block w-1.25 h-1.25 rounded-full shrink-0 ${priorityDot(service.priority)}`}
          />
          <span
            className={`text-xs font-medium leading-none ${
              service.priority === "CRITICAL"
                ? "text-risk"
                : service.priority === "HIGH"
                  ? "text-warn"
                  : "text-ink-4"
            }`}
          >
            {priorityLabel(service.priority)}
          </span>
        </span>
      </div>

      {/* Owner role */}
      {service.ownerRole ? (
        <span className="mt-1.5 text-xs text-ink-5 truncate">
          {service.ownerRole}
        </span>
      ) : null}

      {/* Bottom-right badge */}
      {active ? (
        <span
          className={[
            "absolute bottom-2 right-2 text-xs font-semibold uppercase tracking-wider transition-colors",
            custom
              ? "text-accent/60 group-hover:text-risk/60"
              : "text-ok/70 group-hover:text-risk/60",
          ].join(" ")}
        >
          {custom ? "Custom" : "Active"}
        </span>
      ) : null}
    </button>
  );
}

export function WorkstreamServicesModal({
  open,
  onOpenChange,
  workstreamName,
  services,
  isLoading = false,
  togglingSlug = null,
  onToggle,
  onCreateService,
}: WorkstreamServicesModalProperties) {
  const activeCount = services.filter((s) => s.active).length;
  const total = services.length;

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        hideClose
        className="bg-paper border-rule max-w-5xl! p-0 gap-0 overflow-hidden"
      >
        {/* Header */}
        <DialogHeader className="flex flex-row items-center justify-between px-6 py-4 border-b border-rule bg-eo-card gap-0">
          <div className="flex flex-col gap-0.5">
            <DialogTitle className="text-xs font-semibold text-ink leading-none">
              {workstreamName}
            </DialogTitle>
            {!isLoading && total > 0 ? (
              <p className="text-xs text-ink-4 leading-none m-0">
                <span className="text-ok font-medium">{activeCount}</span>
                {` active · ${total} total — click to toggle`}
              </p>
            ) : (
              <p className="text-xs text-ink-4 leading-none m-0">
                Manage services
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={() => onOpenChange(false)}
            className="grid place-items-center w-7 h-7 rounded-md text-ink-4 hover:text-ink hover:bg-rule transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-accent/50"
          >
            <Icon name="X" size={14} />
          </button>
        </DialogHeader>

        {/* Grid */}
        <div className="overflow-y-auto max-h-[60vh]">
          {isLoading ? (
            <div
              className="grid border-l border-t border-rule"
              style={{ gridTemplateColumns: "repeat(4, 1fr)" }}
            >
              {Array.from({ length: 8 }).map((_, i) => (
                <div
                  key={i}
                  className="aspect-square p-4 border-r border-b border-rule flex flex-col gap-3"
                >
                  <span className="w-8 h-8 rounded-md bg-rule animate-pulse" />
                  <span className="h-3.5 w-3/4 rounded bg-rule animate-pulse" />
                  <span className="h-3 w-1/2 rounded bg-rule animate-pulse mt-auto" />
                </div>
              ))}
            </div>
          ) : total === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 px-8 text-center gap-4">
              <span className="grid place-items-center w-10 h-10 rounded-full bg-eo-card border border-rule text-ink-4">
                <Icon name="Search" size={18} />
              </span>
              <div className="flex flex-col gap-1">
                <p className="text-xs font-medium text-ink m-0">
                  No catalog services for this workstream
                </p>
                <p className="text-xs text-ink-4 m-0">
                  Create a custom service and assign it to this workstream.
                </p>
              </div>
              {onCreateService ? (
                <button
                  type="button"
                  onClick={() => {
                    onOpenChange(false);
                    onCreateService();
                  }}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-md bg-accent text-paper text-xs font-medium hover:bg-accent/90 transition-colors"
                >
                  <Icon name="Plus" size={13} />
                  Create a service
                </button>
              ) : null}
            </div>
          ) : (
            <div
              className="grid border-l border-t border-rule"
              style={{ gridTemplateColumns: "repeat(4, 1fr)" }}
            >
              {services.map((service) => (
                <ServiceTile
                  key={service.slug}
                  service={service}
                  isToggling={togglingSlug === service.slug}
                  onToggle={onToggle}
                />
              ))}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between px-6 py-3 border-t border-rule bg-eo-card">
          <span className="text-xs text-ink-4">
            {isLoading
              ? "Loading…"
              : total > 0
                ? `${activeCount} of ${total} active`
                : "No catalog services"}
          </span>
          <div className="flex items-center gap-3">
            {onCreateService && !isLoading ? (
              <button
                type="button"
                onClick={() => {
                  onOpenChange(false);
                  onCreateService();
                }}
                className="flex items-center gap-1 text-xs font-medium text-accent hover:text-accent/80 transition-colors"
              >
                <Icon name="Plus" size={12} />
                Create service
              </button>
            ) : null}
            <button
              type="button"
              onClick={() => onOpenChange(false)}
              className="px-3 py-1.5 text-xs font-medium text-ink-4 hover:text-ink transition-colors"
            >
              Done
            </button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
