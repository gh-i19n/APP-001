import { describe, expect, it } from "vitest";
import { canonicalizeEventPath } from "../event-routing";

describe("canonicalizeEventPath", () => {
  it("preserves the event sub-route while replacing a stale slug", () => {
    expect(
      canonicalizeEventPath(
        "/events/drafting-event-45cb7c/overview",
        "drafting-event-45cb7c",
        "rooted-for-tomorrow-aginnovate-2026-45cb7c",
      ),
    ).toBe("/events/rooted-for-tomorrow-aginnovate-2026-45cb7c/overview");
  });
});
