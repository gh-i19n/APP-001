import {
  contradictionSummary,
  isBriefDriftContradiction,
} from "@eventorch/event-documents/utilities/brief-understanding-contradiction";
import { describe, expect, it } from "vitest";

describe("contradictionSummary", () => {
  it("uses planner-facing resolution copy instead of schema field details", () => {
    expect(
      contradictionSummary({
        field1: "budget.total",
        value1: 68_500,
        field2: "budget.categories",
        value2: 74_500,
        resolution:
          "Approved budget is £68,500 but estimated spend is £74,500. Cost reduction needed to meet approved budget.",
      }),
    ).toBe(
      "Approved budget is £68,500 but estimated spend is £74,500. Cost reduction needed to meet approved budget.",
    );
  });

  it("falls back to readable field comparisons without a resolution", () => {
    expect(
      contradictionSummary({
        field1: "budget.total",
        value1: 68_500,
        field2: "budget.categories",
        value2: 74_500,
      }),
    ).toBe("Budget is listed as “68,500”, but Estimated spend is “74,500”.");
  });
});

describe("isBriefDriftContradiction", () => {
  it("is true for a brief-vs-confirmed-UOB conflict (field2 starts with brief.)", () => {
    expect(
      isBriefDriftContradiction({
        field1: "eventIdentity.dates",
        field2: "brief.eventIdentity.dates",
      }),
    ).toBe(true);
  });

  it("is false for an intra-document contradiction with no brief. marker", () => {
    expect(
      isBriefDriftContradiction({
        field1: "programme.duration",
        field2: "eventIdentity.duration",
      }),
    ).toBe(false);
  });

  it("is false when field2 is absent", () => {
    expect(isBriefDriftContradiction({ field1: "eventIdentity.dates" })).toBe(
      false,
    );
  });
});
