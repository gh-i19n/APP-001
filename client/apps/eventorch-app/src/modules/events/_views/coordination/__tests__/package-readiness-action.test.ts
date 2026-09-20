import { describe, expect, it } from "vitest";
import {
  readinessActionCopy,
  type PackageReadinessCheck,
} from "../package-readiness-action";

const allocationCheck: PackageReadinessCheck = {
  code: "ALLOCATION",
  label: "Agree the package budget",
  actionLabel: "Agree the package budget",
  complete: false,
  detail: "Set the package spending limit.",
};

describe("readinessActionCopy", () => {
  it("routes Package Leads without commercial authority to review and request a budget decision", () => {
    expect(readinessActionCopy(allocationCheck, false)).toEqual({
      label: "Package budget needs agreement",
      actionLabel: "Review package budget",
      detail:
        "Ask the Lead Planner or financial owner to agree the package spending limit before supplier requirements can be estimated.",
    });
  });

  it("retains the budget-setting action for commercial authorities", () => {
    expect(readinessActionCopy(allocationCheck, true)).toMatchObject({
      label: "Agree the package budget",
      actionLabel: "Agree the package budget",
    });
  });
});
