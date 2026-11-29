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
    // Each tile is its own bordered card. (The minimum height this test once
    // checked was removed deliberately in 0672a366; the grid keeps tiles equal.)
    expect(factCards?.[0]?.className).toContain("rounded-lg");
    expect(factCards?.[0]?.className).toContain("border-border");
    expect(factCards?.[0]?.className).toContain("bg-surface");
    expect(screen.getByText("All essentials confirmed.")).toBeTruthy();
  });

  it("truncates an opted-in tile value while preserving its full title", () => {
    render(
      <FactPanel
        eyebrow=""
        facts={[
          {
            icon: "Location",
            label: "Venue",
            truncate: true,
            value: "San Jose McEnery Convention Center",
          },
        ]}
        title="Event essentials"
        variant="tiles"
      />,
    );

    expect(
      screen.getByText("San Jose McEnery Convention Center").className,
    ).toContain("truncate");
    expect(
      screen.getByTitle("San Jose McEnery Convention Center"),
    ).toBeTruthy();
  });
});
