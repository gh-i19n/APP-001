import { ThemeSwitcher } from "@eventorch/ui/components/theme-switcher";
import { DashboardHeader } from "@eventorch/ui/lib/dashboard";
import { Icon } from "@eventorch/ui/lib/icons/icon";
import { GlobalSearchInput } from "@eventorch/ui/lib/inputs";
import type { EventBlueprint, EventStatus } from "../types/orchestration";

interface OrchestrationDashboardHeaderProperties {
  readonly activeStage: EventStatus;
  readonly blueprint: EventBlueprint;
  readonly isFetching: boolean;
}

export function OrchestrationDashboardHeader({
  activeStage,
  blueprint,
  isFetching,
}: OrchestrationDashboardHeaderProperties) {
  const title = blueprint.name?.trim() || "Untitled event";

  return (
    <div className="border-b px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
      <DashboardHeader
        actionComponent={<HeaderActions />}
        icon={<Icon name="Diagram" size={22} />}
        subtitle={
          <HeaderMeta
            activeStage={activeStage}
            blueprint={blueprint}
            isFetching={isFetching}
          />
        }
        title={title}
        titleClassName="text-2xl font-semibold"
      />
    </div>
  );
}

function HeaderActions() {
  return (
    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
      <div className="relative min-w-0 sm:w-80">
        <GlobalSearchInput
          inputClassName={`placeholder:text-sm`}
          className={`bg-card`}
          emptyMessage="No matching event services found."
          placeholder="Search services, teams, tasks..."
        />
      </div>
      <ThemeSwitcher />
    </div>
  );
}

function HeaderMeta({
  activeStage,
  blueprint,
  isFetching,
}: {
  readonly activeStage: EventStatus;
  readonly blueprint: EventBlueprint;
  readonly isFetching: boolean;
}) {
  const stageLabel = activeStage.charAt(0) + activeStage.slice(1).toLowerCase();
  const metaItems = collectMetaItems(blueprint);

  return (
    <div className="mt-1 space-y-1">
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted-foreground">
        <span>Events</span>
        <span aria-hidden>/</span>
        <span className="font-medium text-foreground">{blueprint.name}</span>
        <span aria-hidden>/</span>
        <span className="font-semibold text-foreground">{stageLabel}</span>
        {isFetching ? (
          <>
            <span aria-hidden>/</span>
            <span>Syncing</span>
          </>
        ) : null}
      </div>
      {metaItems.length > 0 ? (
        <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-muted-foreground">
          {metaItems.map((item) => (
            <span className="inline-flex items-center gap-1.5" key={item.label}>
              <Icon name={item.icon} size={14} />
              <span className="text-foreground">{item.value}</span>
            </span>
          ))}
        </div>
      ) : null}
    </div>
  );
}

type MetaItem = {
  readonly label: string;
  readonly icon: "Calendar" | "Profile2User" | "FileSpreadsheet" | "Diagram";
  readonly value: string;
};

function collectMetaItems(blueprint: EventBlueprint): readonly MetaItem[] {
  const items: MetaItem[] = [];

  if (blueprint.category && blueprint.category.trim().length > 0) {
    items.push({
      label: "category",
      icon: "Diagram",
      value: blueprint.category.replaceAll("_", " "),
    });
  }
  if (blueprint.venue && blueprint.venue.trim().length > 0) {
    items.push({ label: "venue", icon: "Diagram", value: blueprint.venue });
  }
  if (blueprint.dateRange && blueprint.dateRange.trim().length > 0) {
    items.push({
      label: "date",
      icon: "Calendar",
      value: blueprint.dateRange,
    });
  }
  if (blueprint.expectedAttendance > 0) {
    items.push({
      label: "attendees",
      icon: "Profile2User",
      value: `${blueprint.expectedAttendance.toLocaleString()} attendees`,
    });
  }
  if (blueprint.budget > 0) {
    items.push({
      label: "budget",
      icon: "FileSpreadsheet",
      value: formatBudget(blueprint.budget),
    });
  }

  return items;
}

function formatBudget(value: number): string {
  if (!Number.isFinite(value)) return "—";
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(value);
}
