import { describe, expect, it } from "vitest";

import {
  buildPlanningIssueAnswer,
  isApprovedPlanStatus,
} from "@/features/concept/utilities/plan-dashboard-helpers";

describe("plan dashboard wiring helpers", () => {
  it("maps free-text issue answers to the backend patch-generator contract", () => {
    expect(buildPlanningIssueAnswer({ response: " Power + rigging " })).toEqual(
      {
        required: true,
        details: "Power + rigging",
      },
    );
  });

  it("recognizes approved plans as read-only", () => {
    expect(isApprovedPlanStatus("PLANNING_APPROVED")).toBe(true);
    expect(isApprovedPlanStatus("NEEDS_PLANNER_REVIEW")).toBe(false);
  });
});
