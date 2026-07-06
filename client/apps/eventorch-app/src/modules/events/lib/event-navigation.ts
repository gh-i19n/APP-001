import type { AnyIconName } from "@eventorch/ui/lib/icons/types";
import type { EventorchSectionId } from "../_views/dashboards/shared/design-types";

export interface EventNavigationItem {
  readonly id: EventorchSectionId;
  readonly label: string;
  readonly icon: AnyIconName;
  readonly href: (eventId: string) => string;
}

export interface EventSubNavigationItem {
  readonly id: string;
  readonly label: string;
  readonly href: (eventId: string) => string;
}

export const EVENT_NAVIGATION: readonly EventNavigationItem[] = [
  {
    id: "overview",
    label: "Overview",
    icon: "Home",
    href: (id) => `/events/${id}/overview`,
  },
  {
    id: "my-work",
    label: "My Work",
    icon: "ClipboardList",
    href: (id) => `/events/${id}/my-work`,
  },
  {
    id: "plan",
    label: "Plan",
    icon: "LayoutDashboard",
    href: (id) => `/events/${id}/plan/understanding`,
  },
  {
    id: "delivery",
    label: "Delivery",
    icon: "Briefcase",
    href: (id) => `/events/${id}/delivery/services`,
  },
  {
    id: "budget",
    label: "Budget",
    icon: "Wallet",
    href: (id) => `/events/${id}/budget`,
  },
  {
    id: "files",
    label: "Files",
    icon: "Folder",
    href: (id) => `/events/${id}/files`,
  },
  {
    id: "people",
    label: "People",
    icon: "People",
    href: (id) => `/events/${id}/people`,
  },
  {
    id: "activity",
    label: "Activity",
    icon: "Clock",
    href: (id) => `/events/${id}/activity`,
  },
];

export const PLAN_NAVIGATION: readonly EventSubNavigationItem[] = [
  {
    id: "understanding",
    label: "Understanding",
    href: (id) => `/events/${id}/plan/understanding`,
  },
  {
    id: "strategy",
    label: "Strategy",
    href: (id) => `/events/${id}/plan/strategy`,
  },
  {
    id: "open-items",
    label: "Open Items",
    href: (id) => `/events/${id}/plan/open-items`,
  },
  {
    id: "services",
    label: "Services",
    href: (id) => `/events/${id}/plan/services`,
  },
  {
    id: "risks",
    label: "Risks",
    href: (id) => `/events/${id}/plan/risks`,
  },
  {
    id: "dependencies",
    label: "Dependencies",
    href: (id) => `/events/${id}/plan/dependencies`,
  },
];

export const DELIVERY_NAVIGATION: readonly EventSubNavigationItem[] = [
  {
    id: "services",
    label: "Services",
    href: (id) => `/events/${id}/delivery/services`,
  },
  {
    id: "schedule",
    label: "Schedule",
    href: (id) => `/events/${id}/delivery/schedule`,
  },
  {
    id: "vendors",
    label: "Vendors",
    href: (id) => `/events/${id}/delivery/vendors`,
  },
  {
    id: "run-of-show",
    label: "Run of Show",
    href: (id) => `/events/${id}/delivery/run-of-show`,
  },
];

export function eventSubNavigation(
  section: EventorchSectionId,
): readonly EventSubNavigationItem[] {
  if (section === "plan") return PLAN_NAVIGATION;
  if (section === "delivery") return DELIVERY_NAVIGATION;
  return [];
}

export function isNavigationPathActive(
  pathname: string,
  href: string,
): boolean {
  const currentPath = normalizePath(pathname);
  const targetPath = normalizePath(href);

  return currentPath === targetPath || currentPath.startsWith(`${targetPath}/`);
}

function normalizePath(value: string): string {
  const [path] = value.split(/[?#]/, 1);
  if (!path || path === "/") return "/";
  return path.replace(/\/+$/, "");
}
