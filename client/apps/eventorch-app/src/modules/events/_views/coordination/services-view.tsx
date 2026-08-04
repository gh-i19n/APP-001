"use client";

import { Badge } from "@eventorch/ui/components/badge";
import {
  Card,
  CardContent,
  CardHeader,
  CardTitle,
} from "@eventorch/ui/components/card";
import {
  Empty,
  EmptyDescription,
  EmptyHeader,
  EmptyMedia,
  EmptyTitle,
} from "@eventorch/ui/components/empty";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { useParams } from "next/navigation";
import { useCoordinationCommercialWorkspace } from "../../hooks/use-corporate-plan";
import { DesignShell } from "../dashboards/shared/design-shell";
import {
  ENGAGEMENT_STATUS_LABELS,
  PACKAGE_STATUS_LABELS,
} from "./planner-language";

/** Projects external provider work from packages without creating a second service model. */
export function ServicesView() {
  const params = useParams<{ readonly eventId?: string }>();
  const eventId =
    typeof params.eventId === "string" ? params.eventId : undefined;
  const workspace = useCoordinationCommercialWorkspace(eventId);
  const engagements = (workspace.data?.packages ?? []).flatMap(
    (deliveryPackage) =>
      deliveryPackage.serviceEngagements.map((engagement) => ({
        engagement,
        deliveryPackage,
      })),
  );

  return (
    <DesignShell active="coordination">
      {() => (
        <section className="mx-auto max-w-7xl px-4 pb-10 pt-6 sm:px-6 lg:px-10 lg:pb-14">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Services
          </p>
          <h1 className="mt-1 font-serif text-3xl font-semibold text-foreground">
            Provider services
          </h1>
          <p className="mt-1 max-w-3xl text-sm leading-relaxed text-foreground-muted">
            See every service that needs an external provider, where it sits in
            procurement, and the work it supports.
          </p>

          {!workspace.isLoading && engagements.length === 0 ? (
            <Empty className="mt-6 border border-border-strong bg-surface">
              <EmptyHeader>
                <EmptyMedia variant="icon">
                  <Icon name="Briefcase" size={20} />
                </EmptyMedia>
                <EmptyTitle>No provider services yet</EmptyTitle>
                <EmptyDescription>
                  Add a service to the relevant delivery package when outside
                  support is needed.
                </EmptyDescription>
              </EmptyHeader>
            </Empty>
          ) : (
            <div className="mt-6 grid gap-4 lg:grid-cols-2">
              {engagements.map(({ engagement, deliveryPackage }) => (
                <Card
                  className="border border-border-strong bg-surface"
                  key={engagement.id}
                >
                  <CardHeader>
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <p className="text-xs font-medium text-primary">
                          {deliveryPackage.packageCode} · {deliveryPackage.name}
                        </p>
                        <CardTitle className="mt-1 text-base text-foreground">
                          {engagement.name}
                        </CardTitle>
                      </div>
                      <Badge variant="outline">
                        {ENGAGEMENT_STATUS_LABELS[engagement.lifecycleStatus]}
                      </Badge>
                    </div>
                  </CardHeader>
                  <CardContent>
                    <p className="text-sm leading-relaxed text-foreground-muted">
                      {engagement.brief}
                    </p>
                    <div className="mt-4 flex flex-wrap gap-2 text-xs text-foreground-muted">
                      <span>
                        Package:{" "}
                        {PACKAGE_STATUS_LABELS[deliveryPackage.lifecycleStatus]}
                      </span>
                      <span>·</span>
                      <span>
                        Target: {engagement.targetDeliveryDate ?? "Not set"}
                      </span>
                    </div>
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </section>
      )}
    </DesignShell>
  );
}
