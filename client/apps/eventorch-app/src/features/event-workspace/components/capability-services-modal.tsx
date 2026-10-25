"use client";

import type { AnyIconName } from "@eventorch/icons";
import { Icon } from "@eventorch/icons";
import { ActionButton } from "@eventorch/ui/components/action-button";
import { AppDialog } from "@eventorch/ui/components/app-dialog";
import { cn } from "@eventorch/ui/lib/utils";

export interface CapabilityServiceOption {
  readonly slug: string;
  readonly name: string;
  readonly category: string;
  readonly priority: string;
  readonly ownerRole: string;
  readonly riskIfMissing?: string | null;
  readonly active: boolean;
  readonly custom: boolean;
}

interface CapabilityServicesModalProperties {
  readonly open: boolean;
  readonly onOpenChange: (open: boolean) => void;
  readonly capabilityName: string;
  readonly services: readonly CapabilityServiceOption[];
  readonly isLoading?: boolean;
  readonly togglingSlug?: string | null;
  readonly onToggle?: (slug: string, currentlyActive: boolean) => void;
  readonly onCreateService?: () => void;
}

function priorityDot(priority: string) {
  if (priority === "CRITICAL") return "bg-danger";
  if (priority === "HIGH") return "bg-warning";
  if (priority === "MEDIUM") return "bg-primary";
  return "bg-foreground-muted";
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
    return "Danger";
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
    return "TrendUp";
  if (c.includes("brand") || c.includes("signage")) return "ColorSwatch";
  if (c.includes("photo") || c.includes("video") || c.includes("media"))
    return "Eye";
  if (
    c.includes("finance") ||
    c.includes("budget") ||
    c.includes("procurement")
  )
    return "WalletMoney";
  if (c.includes("programme") || c.includes("content")) return "Element3";
  if (c.includes("insurance")) return "DocumentText";
  if (c.includes("governance") || c.includes("stakeholder")) return "People";
  return "Setting2";
}

function humanizeCategory(raw: string) {
  return raw
    .replaceAll("_", " ")
    .toLowerCase()
    .replace(/\b\w/g, (c) => c.toUpperCase());
}

/**
 * One clickable tile in the capability services grid. The whole tile acts as
 * a toggle button (backed by MainButton so it shares the app's button
 * behavior/disabled-state handling) — clicking it activates, deactivates, or
 * removes the service depending on whether it's a catalog service or a
 * custom one. The visual layout (icon, priority bar, status badge) is fully
 * custom, so it's passed to MainButton as children rather than using the
 * icon/label props.
 */
function ServiceTile({
  service,
  isToggling,
  onToggle,
}: {
  readonly service: CapabilityServiceOption;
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
    <ActionButton
      type="button"
      isDisabled={isToggling}
      onClick={() => onToggle?.(service.slug, active)}
      title={clickLabel}
      aria-pressed={active}
      className={cn(
        "group relative flex flex-col p-4 text-left aspect-square transition-all duration-150 h-auto",
        "border-r border-b focus:outline-none focus-visible:ring-2 focus-visible:ring-inset",
        "disabled:cursor-wait",
        active
          ? "border-r-primary/20 bg-primary-subtle/20 hover:border-r-danger/20 hover:bg-danger-subtle/20 focus-visible:ring-primary/50"
          : "border-r-border bg-surface hover:bg-surface-hover focus-visible:ring-primary/40",
      )}
    >
      {/* Priority bar top edge */}
      <span
        className={cn(
          "absolute top-0 left-0 right-0 h-0.5",
          priorityDot(service.priority),
          active ? "opacity-80" : "opacity-30 group-hover:opacity-60",
          "transition-opacity",
        )}
      />

      {/* Loading overlay */}
      {isToggling ? (
        <span className="absolute inset-0 grid place-items-center bg-surface/70 z-10">
          <span className="w-5 h-5 rounded-full border-2 border-primary border-t-transparent animate-spin" />
        </span>
      ) : null}

      {/* Status indicator — top-right corner */}
      <span
        className={[
          "absolute top-2 right-2 flex items-center justify-center w-5 h-5 rounded-full border transition-all",
          active
            ? "bg-success/10 border-success/40 text-success group-hover:bg-danger/10 group-hover:border-danger/40 group-hover:text-danger"
            : "bg-surface border-border text-foreground-muted group-hover:border-primary/50 group-hover:text-primary",
        ].join(" ")}
      >
        <Icon name={active ? "TickCircle" : "Add"} size={10} />
        {/* On hover for active tiles, overlay a removal cue via the border/bg color change above */}
      </span>

      {/* Category icon */}
      <span
        className={[
          "shrink-0 grid place-items-center w-8 h-8 rounded-md border transition-colors mb-3",
          active
            ? "bg-primary-subtle/30 border-primary/30 text-primary"
            : "bg-surface border-border text-foreground-muted group-hover:text-primary group-hover:border-primary/30",
        ].join(" ")}
      >
        <Icon name={categoryIcon(service.category) as AnyIconName} size={15} />
      </span>

      {/* Service name */}
      <span
        className={cn(
          "text-xs font-semibold leading-snug line-clamp-2 flex-1",
          active ? "text-foreground" : "text-foreground-muted",
        )}
      >
        {service.name}
      </span>

      {/* Category + priority */}
      <div className="mt-2.5 flex flex-col gap-1">
        <span className="text-xs text-foreground-muted leading-none truncate">
          {humanizeCategory(service.category)}
        </span>
        <span className="flex items-center gap-1">
          <span
            className={cn(
              "inline-block w-1.25 h-1.25 rounded-full shrink-0",
              priorityDot(service.priority),
            )}
          />
          <span
            className={cn(
              "text-xs font-medium leading-none",
              service.priority === "CRITICAL"
                ? "text-danger"
                : service.priority === "HIGH"
                  ? "text-warning"
                  : "text-foreground-muted",
            )}
          >
            {priorityLabel(service.priority)}
          </span>
        </span>
      </div>

      {/* Owner role */}
      {service.ownerRole ? (
        <span className="mt-1.5 text-xs text-foreground-muted truncate">
          {service.ownerRole}
        </span>
      ) : null}

      {/* Bottom-right badge */}
      {active ? (
        <span
          className={[
            "absolute bottom-2 right-2 text-xs font-semibold transition-colors",
            custom
              ? "text-primary/60 group-hover:text-danger/60"
              : "text-success/70 group-hover:text-danger/60",
          ].join(" ")}
        >
          {custom ? "Custom" : "Active"}
        </span>
      ) : null}
    </ActionButton>
  );
}

export function CapabilityServicesModal({
  open,
  onOpenChange,
  capabilityName,
  services,
  isLoading = false,
  togglingSlug = null,
  onToggle,
  onCreateService,
}: CapabilityServicesModalProperties) {
  const activeCount = services.filter((s) => s.active).length;
  const total = services.length;

  return (
    <AppDialog
      open={open}
      onOpenChange={onOpenChange}
      title={capabilityName}
      className="max-w-5xl!"
      footer={
        <div className="flex items-center justify-between">
          <span className="text-xs text-foreground-muted">
            {isLoading
              ? "Loading…"
              : total > 0
                ? `${activeCount} of ${total} active`
                : "No catalog services"}
          </span>
          <div className="flex items-center gap-3">
            {onCreateService && !isLoading ? (
              <ActionButton
                type="button"
                size="sm"
                variant="ghost"
                onClick={() => {
                  onOpenChange(false);
                  onCreateService();
                }}
              >
                <Icon name="Add" size={12} />
                Create service
              </ActionButton>
            ) : null}
            <ActionButton
              type="button"
              size="sm"
              variant="ghost"
              onClick={() => onOpenChange(false)}
            >
              Done
            </ActionButton>
          </div>
        </div>
      }
    >
      {/* Subtitle */}
      {!isLoading && total > 0 ? (
        <p className="text-xs text-foreground-muted m-0 mb-3">
          <span className="text-success font-medium">{activeCount}</span>
          {` active · ${total} total — click to toggle`}
        </p>
      ) : null}

      {/* Grid */}
      {isLoading ? (
        <div className="grid grid-cols-2 border-l border-t border-border sm:grid-cols-3 lg:grid-cols-4">
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="aspect-square p-4 border-r border-b border-border flex flex-col gap-3"
            >
              <span className="w-8 h-8 rounded-md bg-border animate-pulse" />
              <span className="h-3.5 w-3/4 rounded bg-border animate-pulse" />
              <span className="h-3 w-1/2 rounded bg-border animate-pulse mt-auto" />
            </div>
          ))}
        </div>
      ) : total === 0 ? (
        <div className="flex flex-col items-center justify-center py-14 px-8 text-center gap-4">
          <span className="grid place-items-center w-10 h-10 rounded-full bg-surface border border-border text-foreground-muted">
            <Icon name="SearchNormal" size={18} />
          </span>
          <div className="flex flex-col gap-1">
            <p className="text-xs font-medium text-foreground m-0">
              No catalog services for this capability
            </p>
            <p className="text-xs text-foreground-muted m-0">
              Create a custom service and file it under this capability.
            </p>
          </div>
          {onCreateService ? (
            <ActionButton
              type="button"
              size="sm"
              onClick={() => {
                onOpenChange(false);
                onCreateService();
              }}
            >
              <Icon name="Add" size={13} />
              Create a service
            </ActionButton>
          ) : null}
        </div>
      ) : (
        <div className="grid grid-cols-2 border-l border-t border-border sm:grid-cols-3 lg:grid-cols-4">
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
    </AppDialog>
  );
}
