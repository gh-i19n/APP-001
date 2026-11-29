import {
  EVENT_LIFECYCLE_NAVIGATION,
  EVENT_SHARED_NAVIGATION,
  buildEventBreadcrumbTrail,
  deriveCurrentStage,
  isNavigationPathActive,
  resolveStageStates,
  stageEntryHref,
  stageStatusFor,
} from "@/features/event-workspace/utilities/event-navigation";
import type { EventStageStates } from "@eventorch/api/contracts/orchestration";
import { describe, expect, it } from "vitest";

describe("isNavigationPathActive", () => {
  it("matches the exact section route", () => {
    expect(
      isNavigationPathActive(
        "/events/event-1/coordination/services",
        "/events/event-1/coordination/services",
      ),
    ).toBe(true);
  });

  it("matches nested routes and ignores query strings", () => {
    expect(
      isNavigationPathActive(
        "/events/event-1/coordination/master-plan/fullscreen?focus=critical",
        "/events/event-1/coordination/master-plan",
      ),
    ).toBe(true);
  });

  it("does not match similarly prefixed sibling routes", () => {
    expect(
      isNavigationPathActive(
        "/events/event-1/coordination/services-archive",
        "/events/event-1/coordination/services",
      ),
    ).toBe(false);
  });
});

describe("lifecycle navigation", () => {
  it("orders the five stages as the canonical 5 Cs", () => {
    expect(EVENT_LIFECYCLE_NAVIGATION.map((stage) => stage.stage)).toEqual([
      "CONCEPT",
      "COORDINATION",
      "CONTROL",
      "CULMINATION",
      "CLOSEOUT",
    ]);
  });

  it("keeps every stage at six sections or fewer", () => {
    for (const stage of EVENT_LIFECYCLE_NAVIGATION) {
      expect(stage.sections.length).toBeLessThanOrEqual(6);
    }
  });

  // Concept gained an Overview landing section (89ef94ec) and the Budget
  // Estimate "commercial" section (e6268e08) after this test was written.
  it("keeps Brief Understanding inside the canonical Concept IA", () => {
    const concept = EVENT_LIFECYCLE_NAVIGATION.find(
      (stage) => stage.id === "concept",
    );
    expect(concept?.sections.map((section) => section.id)).toEqual([
      "overview",
      "brief",
      "big-idea",
      "open-questions",
      "commercial",
      "approval",
    ]);
  });

  it("routes a stage entry to its first built section", () => {
    expect(stageEntryHref("concept", "event-1")).toBe(
      "/events/event-1/concept",
    );
    expect(stageEntryHref("coordination", "event-1")).toBe(
      "/events/event-1/coordination/master-plan",
    );
    expect(stageEntryHref("control", "event-1")).toBe(
      "/events/event-1/control/centre",
    );
    expect(stageEntryHref("closeout", "event-1")).toBe(
      "/events/event-1/closeout/checklist",
    );
  });
});

describe("stage state resolution", () => {
  const states: EventStageStates = {
    concept: "COMPLETE",
    coordination: "IN_PROGRESS",
    control: "NOT_STARTED",
    culmination: "NOT_STARTED",
    closeout: "NOT_STARTED",
  };

  it("derives the current stage as the first incomplete stage", () => {
    expect(deriveCurrentStage(states)).toBe("coordination");
  });

  it("reads a stage status from the states record", () => {
    expect(stageStatusFor(states, "concept")).toBe("COMPLETE");
    expect(stageStatusFor(states, "control")).toBe("NOT_STARTED");
  });

  it("prefers real stage states over the legacy fallback", () => {
    expect(resolveStageStates(states, "COMPLETED")).toBe(states);
  });

  it("maps a legacy status onto stage states when none are present", () => {
    const fallback = resolveStageStates(null, "COORDINATION");
    expect(fallback.concept).toBe("COMPLETE");
    expect(fallback.coordination).toBe("COMPLETE");
    expect(fallback.control).toBe("IN_PROGRESS");
    expect(deriveCurrentStage(fallback)).toBe("control");
  });
});

describe("shared records navigation", () => {
  it("keeps activity and messages as isolated records sections", () => {
    expect(EVENT_SHARED_NAVIGATION.map((item) => item.id)).toEqual([
      "budget",
      "documents",
      "people",
      "activity",
      "messages",
    ]);
  });

  it("labels the discussion section as Messages", () => {
    const messages = EVENT_SHARED_NAVIGATION.find(
      (item) => item.id === "messages",
    );
    expect(messages?.label).toBe("Messages");
    expect(messages?.href("event-1")).toBe("/events/event-1/messages");
  });

  it("trails Events / event / Messages for the messages page", () => {
    expect(
      buildEventBreadcrumbTrail(
        "messages",
        "event-1",
        "Product Summit",
        "/events/event-1/messages",
      ),
    ).toEqual([
      { label: "Events", href: "/events" },
      { label: "Product Summit", href: "/events/event-1/overview" },
      { label: "Messages" },
    ]);
  });
});

describe("buildEventBreadcrumbTrail", () => {
  it("falls back to the event name alone while the event id is unresolved", () => {
    expect(
      buildEventBreadcrumbTrail("concept", undefined, "Untitled event", "/"),
    ).toEqual([
      { label: "Events", href: "/events" },
      { label: "Untitled event" },
    ]);
  });

  // A stage's index page is now its exact-match Overview section (89ef94ec),
  // so the trail ends in that section like any other built section.
  it("trails Events / event / stage / Overview on a stage's own index page", () => {
    expect(
      buildEventBreadcrumbTrail(
        "concept",
        "event-1",
        "Product Summit",
        "/events/event-1/concept",
      ),
    ).toEqual([
      { label: "Events", href: "/events" },
      { label: "Product Summit", href: "/events/event-1/overview" },
      { label: "Concept", href: "/events/event-1/concept" },
      { label: "Overview" },
    ]);
  });

  it("trails Events / event / stage / section on a built stage section", () => {
    expect(
      buildEventBreadcrumbTrail(
        "concept",
        "event-1",
        "Product Summit",
        "/events/event-1/concept/brief",
      ),
    ).toEqual([
      { label: "Events", href: "/events" },
      { label: "Product Summit", href: "/events/event-1/overview" },
      { label: "Concept", href: "/events/event-1/concept" },
      { label: "Brief" },
    ]);
  });

  it("links Coordination to its implemented Master Plan entry point", () => {
    expect(
      buildEventBreadcrumbTrail(
        "coordination",
        "event-1",
        "Product Summit",
        "/events/event-1/coordination/master-plan",
      ),
    ).toEqual([
      { label: "Events", href: "/events" },
      { label: "Product Summit", href: "/events/event-1/overview" },
      {
        label: "Coordination",
        href: "/events/event-1/coordination/master-plan",
      },
      { label: "Master Plan" },
    ]);
  });

  it("trails Events / event / section for a flat (non-lifecycle) page", () => {
    expect(
      buildEventBreadcrumbTrail(
        "budget",
        "event-1",
        "Product Summit",
        "/events/event-1/budget",
      ),
    ).toEqual([
      { label: "Events", href: "/events" },
      { label: "Product Summit", href: "/events/event-1/overview" },
      { label: "Budget" },
    ]);
  });

  it("collapses to Events / event on the overview page itself", () => {
    expect(
      buildEventBreadcrumbTrail(
        "overview",
        "event-1",
        "Product Summit",
        "/events/event-1/overview",
      ),
    ).toEqual([
      { label: "Events", href: "/events" },
      { label: "Product Summit" },
    ]);
  });
});
