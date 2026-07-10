import { render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import type { EventorchData } from "./design-types";
import { PlanChecklistRail } from "./plan-checklist-rail";

vi.mock("next/navigation", () => ({
  useParams: () => ({ eventId: "evt-1" }),
}));

const data = {
  planId: "plan-1",
  event: {
    name: "Coordination Summit",
    client: "Example Client",
    code: "EVT-001",
    slug: "coordination-summit",
    createdByName: "Planner",
    isDatePast: false,
    venue: "Grand Hall",
    venueAddress: "1 Example Street",
    dates: "Jun 15, 2026 - Jun 16, 2026",
    timezone: "UTC",
    daysToGo: 14,
    attendees: 200,
    budgetLabel: "£50,000",
    classification: "Corporate event",
    owner: "Planner",
    ownerRole: "Planning owner",
    corporateClient: "Example Client",
    leadPlannerName: "Lead Planner",
    planningDeadline: "2026-05-30",
    planningCurrency: "GBP",
    description: "Coordination handover test",
  },
  readiness: {
    overall: 100,
    streams: [],
  },
  coordinationHandover: {
    outcome: "READY_WITH_GAPS",
    coveragePercent: 95,
    blockerCount: 0,
    warningCount: 1,
    canApprove: true,
    groups: [
      {
        code: "PLAN_FOUNDATION",
        label: "Plan foundation",
        checks: [
          {
            code: "BRIEF_CONFIRMED",
            group: "PLAN_FOUNDATION",
            label: "Understanding of the Brief confirmed",
            detail: "The Understanding of the Brief has been confirmed.",
            severity: "BLOCKER",
            complete: true,
            references: [],
            route: "/events/evt-1/plan/understanding",
          },
          {
            code: "BIG_IDEA_APPROVED",
            group: "PLAN_FOUNDATION",
            label: "Big Idea approved",
            detail: "The Big Idea blueprint is approved.",
            severity: "BLOCKER",
            complete: true,
            references: [],
            route: "/events/evt-1/plan/strategy",
          },
        ],
      },
      {
        code: "RISK_AND_DECISIONS",
        label: "Risk and decisions",
        checks: [
          {
            code: "OPEN_NON_BLOCKING_ISSUES_TRACKED",
            group: "RISK_AND_DECISIONS",
            label: "Non-blocking issues are acknowledged",
            detail: "1 open planning issue(s): Confirm catering.",
            severity: "WARNING",
            complete: false,
            references: [
              {
                type: "issue",
                id: "issue-1",
                label: "Confirm catering",
              },
            ],
            route: "/events/evt-1/plan/open-items",
          },
        ],
      },
    ],
  },
  definitionOfDone: {
    canApprove: true,
    items: [],
  },
  objectives: [],
  stakeholders: [],
  workstreams: [],
  services: [],
  risks: [],
  budget: null,
  feed: [],
  schedule: null,
  dependencyNodes: [],
  dependencyEdges: [],
} satisfies EventorchData;

describe("PlanChecklistRail", () => {
  it("renders grouped coordination handover readiness", () => {
    render(<PlanChecklistRail data={data} />);

    expect(screen.getByText("Coordination handover")).toBeInTheDocument();
    expect(screen.getByText("Ready with gaps")).toBeInTheDocument();
    expect(screen.getByText("Gate open")).toBeInTheDocument();
    expect(screen.getByText("Plan foundation")).toBeInTheDocument();
    expect(screen.getByText("Risk and decisions")).toBeInTheDocument();
    expect(
      screen.getByText("Understanding of the Brief confirmed"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Non-blocking issues are acknowledged"),
    ).toBeInTheDocument();
  });
});
