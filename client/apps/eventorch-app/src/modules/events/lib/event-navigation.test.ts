import { describe, expect, it } from "vitest";
import { isNavigationPathActive } from "./event-navigation";

describe("isNavigationPathActive", () => {
  it("matches the exact section route", () => {
    expect(
      isNavigationPathActive(
        "/events/event-1/plan/services",
        "/events/event-1/plan/services",
      ),
    ).toBe(true);
  });

  it("matches nested routes and ignores query strings", () => {
    expect(
      isNavigationPathActive(
        "/events/event-1/plan/dependencies/fullscreen?focus=critical",
        "/events/event-1/plan/dependencies",
      ),
    ).toBe(true);
  });

  it("does not match similarly prefixed sibling routes", () => {
    expect(
      isNavigationPathActive(
        "/events/event-1/plan/services-archive",
        "/events/event-1/plan/services",
      ),
    ).toBe(false);
  });
});
