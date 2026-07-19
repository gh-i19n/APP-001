import { Badge } from "@eventorch/ui/components/badge";
import { Card, CardContent } from "@eventorch/ui/components/card";
import { cn, formatCurrency, formatInitials } from "@eventorch/ui/lib/utils";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { StatusBadge } from "./status-badge";
import type { OrchestratedService } from "../types/orchestration";

interface ServiceCardProperties {
  readonly service: OrchestratedService;
}

export function ServiceCard({ service }: ServiceCardProperties) {
  if (service.isFallback) {
    return null;
  }

  const isBlocked = service.status === "BLOCKED";
  const isUnassigned = service.status === "NOT_ASSIGNED";

  return (
    <Card
      className={cn(
        "rounded-lg border py-0",
        isBlocked && "border-danger-100 bg-danger-50",
        isUnassigned && "border-dashed",
      )}
    >
      <CardContent className="p-4">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h3 className="text-sm font-semibold leading-snug text-foreground">
              {service.name}
            </h3>
            <p className="mt-1 font-mono text-xs uppercase text-muted-foreground">
              {service.id} / {service.code}
            </p>
          </div>
          <StatusBadge
            providerName={service.provider}
            status={service.status}
          />
        </div>

        <div className="mt-4 space-y-2 text-xs text-muted-foreground">
          <div className="flex items-center gap-2">
            <Icon name="Clock" size={14} />
            <span>{service.schedule}</span>
          </div>
          <div className="flex items-center gap-2">
            <Icon name="Diagram" size={14} />
            <span>
              {service.dependencyIds.length
                ? `Depends on ${service.dependencyIds.join(", ")}`
                : "No upstream dependency"}
            </span>
          </div>
        </div>

        {service.blocker ? (
          <p className="mt-3 rounded-md border border-danger-100 bg-card px-3 py-2 text-xs text-danger">
            {service.blocker}
          </p>
        ) : null}

        <div className="mt-4 flex flex-wrap gap-1.5">
          {service.deliverables.slice(0, 3).map((deliverable) => (
            <Badge key={deliverable} className="px-2 py-1" variant="outline">
              <Icon name="DocumentText" size={12} />
              {deliverable}
            </Badge>
          ))}
        </div>

        <div className="mt-4 flex items-center justify-between gap-3 border-t pt-3">
          <ProviderLabel provider={service.provider} />
          <span className="font-mono text-xs">
            {service.budget === null
              ? "Budget TBD"
              : // OrchestratedService carries no currency; this legacy card is
                // currently unreferenced (no <ServiceCard usages in the app).
                formatCurrency(service.budget, "USD")}
          </span>
        </div>
      </CardContent>
    </Card>
  );
}

function ProviderLabel({ provider }: { readonly provider: string | null }) {
  if (!provider) {
    return <span className="text-xs italic">No provider</span>;
  }

  return (
    <div className="flex min-w-0 items-center gap-2">
      <span className="grid size-6 shrink-0 place-items-center rounded-full bg-default text-xs font-semibold text-default-foreground">
        {formatInitials(provider)}
      </span>
      <span className="truncate text-xs">{provider}</span>
    </div>
  );
}
