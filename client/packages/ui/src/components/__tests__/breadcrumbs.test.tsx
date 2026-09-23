import {
  describe,
  expect,
  it,
  render,
  screen,
} from "@eventorch/test-utils";
import { BreadcrumbTrail } from "../breadcrumbs";

import { vi } from "vitest";

vi.mock("next/navigation", () => ({
  useRouter: () => ({ back: () => undefined }),
}));

describe("BreadcrumbTrail", () => {
  it("labels the landmark and keeps the last item as the current page", () => {
    render(
      <BreadcrumbTrail
        ariaLabel="Event overview"
        items={[
          { label: "Events", href: "/events" },
          { label: "Product Summit" },
        ]}
      />,
    );

    expect(
      screen.getByRole("navigation", { name: "Event overview" }),
    ).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "Events" }).getAttribute("href"),
    ).toBe("/events");
    expect(
      screen.getByText("Product Summit").getAttribute("aria-current"),
    ).toBe("page");
  });
});
