import {
  formatEventWindowDate,
  isOutsideEventWindow,
  needsCommercialAgreement,
  readinessActionCopy,
  type PackageReadinessCheck,
} from "@/features/delivery-packages/utilities/package-readiness-action";
import { setViewerDateTimeContext } from "@eventorch/ui/lib/utils/date-time";
import { describe, expect, it } from "vitest";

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

describe("needsCommercialAgreement", () => {
  it("is true while a draft package still needs its budget agreed", () => {
    expect(needsCommercialAgreement([allocationCheck], "DRAFT")).toBe(true);
  });

  it("is false once the budget requirement is complete", () => {
    expect(
      needsCommercialAgreement(
        [{ ...allocationCheck, complete: true }],
        "DRAFT",
      ),
    ).toBe(false);
  });

  it("is false outside draft, where agreement is no longer the blocker", () => {
    expect(needsCommercialAgreement([allocationCheck], "PLANNED")).toBe(false);
  });
});

describe("isOutsideEventWindow", () => {
  it("flags dates before the event starts and after it ends", () => {
    expect(isOutsideEventWindow("2026-12-24", "2026-12-25", "2027-01-01")).toBe(
      true,
    );
    expect(isOutsideEventWindow("2027-01-02", "2026-12-25", "2027-01-01")).toBe(
      true,
    );
  });

  it("accepts the boundary dates themselves", () => {
    expect(isOutsideEventWindow("2026-12-25", "2026-12-25", "2027-01-01")).toBe(
      false,
    );
    expect(isOutsideEventWindow("2027-01-01", "2026-12-25", "2027-01-01")).toBe(
      false,
    );
    expect(isOutsideEventWindow("2026-12-30", "2026-12-25", "2027-01-01")).toBe(
      false,
    );
  });

  it("never fires on missing dates or bounds", () => {
    expect(isOutsideEventWindow("", "2026-12-25", "2027-01-01")).toBe(false);
    expect(isOutsideEventWindow("2026-12-30", null, "2027-01-01")).toBe(false);
    expect(isOutsideEventWindow("2026-12-30", "2026-12-25", null)).toBe(false);
  });

  // Calendar dates format only once the viewer context is resolved
  // (bd4268ae); until then the raw ISO date is shown.
  it("formats window bounds for display", () => {
    setViewerDateTimeContext({ locale: "en-GB", timeZone: "UTC" });
    try {
      expect(formatEventWindowDate("2026-12-25")).toMatch(/Dec.*2026/);
    } finally {
      setViewerDateTimeContext(null);
    }
  });
});
