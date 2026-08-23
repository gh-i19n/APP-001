import { describe, expect, it, render, screen } from "@eventorch/test-utils";
import { FactPanel } from "../fact-panel";

describe("FactPanel", () => {
  it("renders the overview variant as a labelled responsive fact region", () => {
    const { container } = render(
      <FactPanel
        columns={4}
        eyebrow=""
        facts={[
          {
            icon: "Calendar",
            label: "Event date",
            value: "Sep 15, 2027",
          },
          {
            icon: "Profile",
            label: "Lead planner",
            missing: true,
            value: "Not assigned",
          },
        ]}
        footer={<p>One role needs attention.</p>}
        title="Event essentials"
        variant="overview"
      />,
    );

    expect(
      screen.getByRole("region", { name: "Event essentials" }),
    ).toBeTruthy();
    expect(screen.getByText("Not assigned").className).toContain(
      "text-warning",
    );
    expect(container.querySelector("dl")?.className).toContain(
      "xl:grid-cols-4",
    );
    expect(screen.getByText("One role needs attention.")).toBeTruthy();
  });

  it("renders equal standalone cards in the tiles variant", () => {
    const { container } = render(
      <FactPanel
        columns={4}
        eyebrow=""
        facts={[
          { icon: "Calendar", label: "Event date", value: "Sep 15, 2027" },
          { icon: "Location", label: "Venue", value: "Hangzhou" },
        ]}
        footer={<p>All essentials confirmed.</p>}
        title="Event essentials"
        variant="tiles"
      />,
    );

    const factGrid = container.querySelector("dl");
    const factCards = factGrid?.querySelectorAll(":scope > div");

    expect(factGrid?.className).toContain("xl:grid-cols-4");
    expect(factCards).toHaveLength(2);
    expect(factCards?.[0]?.className).toContain("min-h-36");
    expect(screen.getByText("All essentials confirmed.")).toBeTruthy();
  });
});
