import { describe, expect, it } from "vitest";
import { summarizeServiceHealth } from "../event-overview-health";

describe("summarizeServiceHealth", () => {
  it("keeps not-ready services distinct from at-risk services", () => {
    const summary = summarizeServiceHealth([
      { tone: "ok" },
      { tone: "warn" },
      { tone: "risk" },
      { tone: "info" },
      { tone: "accent" },
    ]);

    expect(summary).toEqual({
      onTrack: 1,
      atRisk: 1,
    });
  });
});
