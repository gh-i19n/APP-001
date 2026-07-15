import { describe, expect, it } from "vitest";
import { contradictionSummary } from "./brief-understanding-contradiction";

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
