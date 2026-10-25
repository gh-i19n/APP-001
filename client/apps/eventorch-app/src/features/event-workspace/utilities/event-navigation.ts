import type { EventorchSectionId } from "@/features/event-workspace/types/design-types";
import type {
  EventStage,
  EventStageStates,
  EventStatus,
  StageStatus,
} from "@eventorch/api/contracts/orchestration";
import type { AnyIconName } from "@eventorch/icons";
import type { BreadcrumbTrailItem } from "@eventorch/ui/components/breadcrumbs";

export type EventStageSlug =
  | "concept"
  | "coordination"
  | "control"
  | "culmination"
  | "closeout";

export interface EventBreadcrumbContext {
  readonly pageLabel?: string;
  readonly parentPackage?: {
    readonly id: string;
    readonly label: string;
  };
}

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
  /**
   * When true, this section counts as active only on an exact path match, not
   * on child paths. Needed for a stage-root landing page (e.g. Concept
   * steps at `/concept`) whose href is a prefix of every sibling section —
   * without this it would light up on every page in the stage.
   */
  readonly exact?: boolean;
}

export interface EventStageNavigationItem {
  readonly id: EventStageSlug;
  readonly stage: EventStage;
  readonly stageNumber: number;
  readonly label: string;
  readonly icon: AnyIconName;
  readonly sections: readonly EventSubNavigationItem[];
}

/** Pinned above the lifecycle: event home and assigned work. */
export const EVENT_WORKSPACE_NAVIGATION: readonly EventNavigationItem[] = [
  {
    id: "overview",
    label: "Event home",
    icon: "Home",
    href: (id) => `/events/${id}/overview`,
  },
  {
    id: "my-work",
    label: "My Work",
    icon: "ClipboardText",
    href: (id) => `/events/${id}/my-work`,
  },
];

/**
 * The 5C lifecycle. Sections list only views that exist today — a future
 * capability must never create a dead-end route (event-lifecycle-workspace.md,
 * navigation rule 1). Closeout gains its Completion Checklist in Wave 5.
 */
export const EVENT_LIFECYCLE_NAVIGATION: readonly EventStageNavigationItem[] = [
  {
    id: "concept",
    stage: "CONCEPT",
    stageNumber: 1,
    label: "Concept",
    icon: "MagicStar",
    sections: [
      {
        // Concept-stage steps. This route is the process guide for Concept;
        // Event home holds cross-stage event facts and the next action.
        id: "overview",
        label: "Steps",
        href: (id) => `/events/${id}/concept`,
        exact: true,
      },
      {
        id: "brief",
        label: "Brief",
        href: (id) => `/events/${id}/concept/brief`,
      },
      {
        id: "big-idea",
        label: "Big Idea",
        href: (id) => `/events/${id}/concept/big-idea`,
      },
      {
        id: "open-questions",
        label: "Brief contradictions",
        href: (id) => `/events/${id}/concept/open-questions`,
      },
      {
        id: "commercial",
        label: "Budget Estimate",
        href: (id) => `/events/${id}/concept/commercial`,
      },
      {
        id: "approval",
        label: "Concept Approval",
        href: (id) => `/events/${id}/concept/approval`,
      },
    ],
  },
  {
    id: "coordination",
    stage: "COORDINATION",
    stageNumber: 2,
    label: "Coordination",
    icon: "Element3",
    sections: [
      {
        id: "master-plan",
        label: "Master Plan",
        href: (id) => `/events/${id}/coordination/master-plan`,
      },
      {
        id: "timeline",
        label: "Timeline & Dependencies",
        href: (id) => `/events/${id}/coordination/timeline`,
      },
      {
        id: "services",
        label: "Services",
        href: (id) => `/events/${id}/coordination/services`,
      },
      {
        id: "vendors",
        label: "Vendors",
        href: (id) => `/events/${id}/coordination/vendors`,
      },
      {
        id: "risks",
        label: "Risks",
        href: (id) => `/events/${id}/coordination/risks`,
      },
      {
        id: "readiness",
        label: "Readiness",
        href: (id) => `/events/${id}/coordination/readiness`,
      },
    ],
  },
  {
    id: "control",
    stage: "CONTROL",
    stageNumber: 3,
    label: "Control",
    icon: "Shield",
    sections: [
      {
        id: "centre",
        label: "Control Centre",
        href: (id) => `/events/${id}/control/centre`,
      },
      {
        id: "risks",
        label: "Risks",
        href: (id) => `/events/${id}/control/risks`,
      },
      {
        id: "approvals",
        label: "Approvals",
        href: (id) => `/events/${id}/control/approvals`,
      },
    ],
  },
  {
    id: "culmination",
    stage: "CULMINATION",
    stageNumber: 4,
    label: "Culmination",
    icon: "Play",
    sections: [
      {
        id: "run-of-show",
        label: "Run of Show",
        href: (id) => `/events/${id}/culmination/run-of-show`,
      },
    ],
  },
  {
    id: "closeout",
    stage: "CLOSEOUT",
    stageNumber: 5,
    label: "Closeout",
    icon: "TaskSquare",
    sections: [
      {
        id: "checklist",
        label: "Completion Checklist",
        href: (id) => `/events/${id}/closeout/checklist`,
      },
      {
        id: "reconciliation",
        label: "Reconciliation",
        href: (id) => `/events/${id}/closeout/reconciliation`,
      },
    ],
  },
];

/** Shared cross-stage sections. */
export const EVENT_SHARED_NAVIGATION: readonly EventNavigationItem[] = [
  {
    id: "budget",
    label: "Budget",
    icon: "Wallet",
    href: (id) => `/events/${id}/budget`,
  },
  {
    id: "documents",
    label: "Documents",
    icon: "Folder",
    href: (id) => `/events/${id}/documents`,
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
  {
    id: "messages",
    label: "Messages",
    icon: "Sms",
    href: (id) => `/events/${id}/messages`,
  },
];

export function eventStageNavigation(
  slug: EventStageSlug,
): EventStageNavigationItem {
  const stage = EVENT_LIFECYCLE_NAVIGATION.find((item) => item.id === slug);
  if (!stage) throw new Error(`Unknown lifecycle stage: ${slug}`);
  return stage;
}

/**
 * The destination of a lifecycle stage: its first built section. Stages
 * without built sections have no destination yet and return null.
 */
export function stageEntryHref(
  slug: EventStageSlug,
  eventId: string,
): string | null {
  // Concept has a dedicated workflow home. Its first sidebar section remains
  // Brief, but lifecycle entry must orient the planner before opening detail.
  if (slug === "concept") return `/events/${eventId}/concept`;
  const [firstSection] = eventStageNavigation(slug).sections;
  return firstSection ? firstSection.href(eventId) : null;
}

const STAGE_STATE_KEYS: Record<EventStageSlug, keyof EventStageStates> = {
  concept: "concept",
  coordination: "coordination",
  control: "control",
  culmination: "culmination",
  closeout: "closeout",
};

/**
 * Fallback mapping mirroring the V91 data migration for records rendered
 * before the blueprint carries stage states (legacy status only).
 */
function stageStatesFromLegacyStatus(
  status: EventStatus | null | undefined,
): EventStageStates {
  const completedThrough = (() => {
    switch (status) {
      case "COORDINATION":
        return 2;
      case "EXECUTION":
        return 3;
      case "COMPLETED":
        return 5;
      default:
        return 0;
    }
  })();

  const order: readonly (keyof EventStageStates)[] = [
    "concept",
    "coordination",
    "control",
    "culmination",
    "closeout",
  ];
  const entries = order.map((key, index) => {
    if (index < completedThrough) return [key, "COMPLETE"] as const;
    if (index === completedThrough) return [key, "IN_PROGRESS"] as const;
    return [key, "NOT_STARTED"] as const;
  });

  return Object.fromEntries(entries) as unknown as EventStageStates;
}

export function resolveStageStates(
  stageStates: EventStageStates | null,
  legacyStatus: EventStatus | null | undefined,
): EventStageStates {
  return stageStates ?? stageStatesFromLegacyStatus(legacyStatus);
}

export function stageStatusFor(
  states: EventStageStates,
  slug: EventStageSlug,
): StageStatus {
  return states[STAGE_STATE_KEYS[slug]];
}

/** The derived current stage: the first stage that is not COMPLETE. */
export function deriveCurrentStage(states: EventStageStates): EventStageSlug {
  const current = EVENT_LIFECYCLE_NAVIGATION.find(
    (item) => stageStatusFor(states, item.id) !== "COMPLETE",
  );
  return current?.id ?? "closeout";
}

export function isNavigationPathActive(
  pathname: string,
  href: string,
  exact = false,
): boolean {
  const currentPath = normalizePath(pathname);
  const targetPath = normalizePath(href);

  // Exact links match only their own path; prefix links (the default) also
  // match any nested child route beneath them.
  if (exact) return currentPath === targetPath;
  return currentPath === targetPath || currentPath.startsWith(`${targetPath}/`);
}

function normalizePath(value: string): string {
  const [path] = value.split(/[?#]/, 1);
  if (!path || path === "/") return "/";
  return path.replace(/\/+$/, "");
}

/**
 * Builds the "Events / {event} / ..." breadcrumb trail for an event
 * workspace page from the same lifecycle-navigation data that drives the
 * sidebar, so the trail can never name a section the sidebar doesn't.
 */
export function buildEventBreadcrumbTrail(
  active: EventorchSectionId,
  eventId: string | undefined,
  eventName: string,
  pathname: string,
  context?: EventBreadcrumbContext,
): readonly BreadcrumbTrailItem[] {
  const eventsRoot: BreadcrumbTrailItem = { label: "Events", href: "/events" };
  if (!eventId) return [eventsRoot, { label: eventName }];

  const overviewHref = `/events/${eventId}/overview`;
  const stage = EVENT_LIFECYCLE_NAVIGATION.find((item) => item.id === active);

  if (stage) {
    // Coordination has no stage-root route. Its first implemented surface is
    // Master Plan; the other lifecycle stages keep their real root links.
    const stageHref =
      stage.id === "coordination"
        ? (stage.sections[0]?.href(eventId) ?? `/events/${eventId}/${stage.id}`)
        : `/events/${eventId}/${stage.id}`;
    const currentPath = normalizePath(pathname);
    const packagePath = `/events/${eventId}/coordination/packages/`;
    const servicePath = `/events/${eventId}/coordination/services/`;
    if (
      stage.id === "coordination" &&
      currentPath === `/events/${eventId}/coordination/master-plan/fullscreen`
    ) {
      return [
        eventsRoot,
        { label: eventName, href: overviewHref },
        { label: stage.label, href: stageHref },
        {
          label: "Timeline & Dependencies",
          href: `/events/${eventId}/coordination/timeline`,
        },
        { label: "Full-screen view" },
      ];
    }
    if (stage.id === "coordination" && currentPath.startsWith(packagePath)) {
      return [
        eventsRoot,
        { label: eventName, href: overviewHref },
        { label: stage.label, href: stageHref },
        { label: context?.pageLabel ?? "Package" },
      ];
    }
    if (stage.id === "coordination" && currentPath.startsWith(servicePath)) {
      const parentPackage = context?.parentPackage;
      return [
        eventsRoot,
        { label: eventName, href: overviewHref },
        { label: stage.label, href: stageHref },
        parentPackage
          ? {
              label: parentPackage.label,
              href: `/events/${eventId}/coordination/packages/${parentPackage.id}?tab=delivery`,
            }
          : {
              label: "Services",
              href: `/events/${eventId}/coordination/services`,
            },
        { label: context?.pageLabel ?? "Service" },
      ];
    }
    const section = stage.sections.find((item) =>
      isNavigationPathActive(pathname, item.href(eventId), item.exact),
    );
    const isStageRoot =
      section?.exact && isNavigationPathActive(pathname, stageHref, true);
    return [
      eventsRoot,
      { label: eventName, href: overviewHref },
      section && !isStageRoot
        ? { label: stage.label, href: stageHref }
        : { label: stage.label },
      ...(section && !isStageRoot ? [{ label: section.label }] : []),
    ];
  }

  const flatSection = [
    ...EVENT_WORKSPACE_NAVIGATION,
    ...EVENT_SHARED_NAVIGATION,
  ].find((item) => item.id === active);

  if (!flatSection || flatSection.id === "overview") {
    return [eventsRoot, { label: eventName }];
  }

  return [
    eventsRoot,
    { label: eventName, href: overviewHref },
    { label: flatSection.label },
  ];
}
