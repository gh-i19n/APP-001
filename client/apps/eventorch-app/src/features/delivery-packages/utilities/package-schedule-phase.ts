import { PACKAGE_SCHEDULE_WINDOW_LABELS } from "@/features/delivery-packages/utilities/planner-language";
import type { PackageScheduleWindow } from "@eventorch/api/contracts/coordination-commercial";

function isCalendarDate(value: string | null | undefined): value is string {
  return typeof value === "string" && /^\d{4}-\d{2}-\d{2}$/.test(value);
}

/** The latest day a Coordination package or its services can be ready. */
export function latestPackageReadyDate(
  eventStart: string | null | undefined,
): string | undefined {
  if (!isCalendarDate(eventStart)) return undefined;
  const date = new Date(`${eventStart}T00:00:00.000Z`);
  if (
    Number.isNaN(date.getTime()) ||
    date.toISOString().slice(0, 10) !== eventStart
  ) {
    return undefined;
  }
  date.setUTCDate(date.getUTCDate() - 1);
  return date.toISOString().slice(0, 10);
}

/** Caps child work dates at both the package ready-by date and event start. */
export function packageReadinessDateLimit(
  packageReadyBy: string | null | undefined,
  eventStart: string | null | undefined,
): string | undefined {
  const beforeEvent = latestPackageReadyDate(eventStart);
  if (!packageReadyBy) return beforeEvent;
  if (!beforeEvent) return packageReadyBy;
  return packageReadyBy < beforeEvent ? packageReadyBy : beforeEvent;
}

/** Labels declared event coverage independently of readiness dates. */
export function eventCoverageLabel(
  phase: PackageScheduleWindow | null | undefined,
): string {
  return phase ? PACKAGE_SCHEDULE_WINDOW_LABELS[phase] : "Coverage not set";
}

/** Explains whether service phases support one clear package summary. */
export function packageEventCoverageLabel(
  phase: PackageScheduleWindow | null | undefined,
  services: readonly {
    readonly scheduleWindow: PackageScheduleWindow | null;
  }[],
): string {
  if (services.length === 0) return "No provider services";
  if (services.some((service) => service.scheduleWindow === null)) {
    return "Service coverage incomplete";
  }
  return eventCoverageLabel(phase);
}
