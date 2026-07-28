"use client";

import { Badge } from "@eventorch/ui/components/badge";
import { Skeleton } from "@eventorch/ui/components/skeleton";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import type { PlanningServiceNode } from "../../../types/corporate-planning";

interface ServicePickerProperties {
  readonly services: readonly PlanningServiceNode[];
  readonly selectedId: string | null;
  readonly onSelect: (serviceId: string) => void;
  readonly isLoading: boolean;
}

function serviceStatusBadge(service: PlanningServiceNode) {
  if (service.acceptedProposalId) {
    return (
      <Badge className="px-2 py-0.5 text-xs" variant="success">
        Accepted
      </Badge>
    );
  }
  const lc = service.lifecycleStatus;
  if (lc === "SOURCING" || lc === "APPROVED_FOR_SOURCING") {
    return (
      <Badge className="px-2 py-0.5 text-xs" variant="info">
        Sourcing
      </Badge>
    );
  }
  if (lc === "PROPOSALS_RECEIVED") {
    return (
      <Badge className="px-2 py-0.5 text-xs" variant="warning">
        Proposals in
      </Badge>
    );
  }
  if (lc === "PROVIDER_SELECTED") {
    return (
      <Badge className="px-2 py-0.5 text-xs" variant="success">
        Selected
      </Badge>
    );
  }
  return null;
}

/** Groups vendor-sourcing choices by catalog category so labels do not look unrelated. */
function groupServicesByCategory(services: readonly PlanningServiceNode[]) {
  return services.reduce<Record<string, PlanningServiceNode[]>>(
    (groups, service) => {
      const category = service.category || "Uncategorised services";
      groups[category] = [...(groups[category] ?? []), service];
      return groups;
    },
    {},
  );
}

export function ServicePicker({
  services,
  selectedId,
  onSelect,
  isLoading,
}: ServicePickerProperties) {
  if (isLoading) {
    return (
      <div className="space-y-1.5 p-1">
        {Array.from({ length: 6 }, (_, i) => (
          <Skeleton key={i} className="h-14 rounded-lg" />
        ))}
      </div>
    );
  }

  if (services.length === 0) {
    return (
      <div className="flex flex-col items-center justify-center gap-2 px-4 py-10 text-center">
        <Icon className="text-ink-5" name="ClipboardList" size={24} />
        <p className="text-sm text-ink-4">
          No services found. Generate a plan to see services here.
        </p>
      </div>
    );
  }

  const groupedServices = groupServicesByCategory(services);

  return (
    <div className="space-y-3 p-1">
      {Object.entries(groupedServices).map(([category, categoryServices]) => (
        <div className="space-y-1" key={category}>
          <p className="px-2 text-xs font-semibold uppercase tracking-widest text-ink-5">
            {category}
          </p>
          {categoryServices.map((service) => {
            const isSelected = service.id === selectedId;
            return (
              <button
                key={service.id}
                className={`flex w-full flex-col gap-1 rounded-lg px-3 py-2.5 text-left transition-colors ${
                  isSelected ? "bg-ink text-paper" : "text-ink hover:bg-eo-card"
                }`}
                type="button"
                onClick={() => onSelect(service.id)}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`text-sm font-medium leading-snug ${
                      isSelected ? "text-paper" : "text-ink"
                    }`}
                  >
                    {service.label}
                  </span>
                  {serviceStatusBadge(service)}
                </div>
                <span
                  className={`text-xs ${isSelected ? "text-paper/60" : "text-ink-5"}`}
                >
                  Catalog service
                  {service.serviceCode ? ` · ${service.serviceCode}` : ""}
                </span>
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
