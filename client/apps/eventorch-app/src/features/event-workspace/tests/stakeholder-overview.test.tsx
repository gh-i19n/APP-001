import { StakeholderOverview } from "@/features/event-workspace/components/stakeholder-overview";
import { describe, expect, it, render, screen } from "@eventorch/test-utils";

describe("StakeholderOverview", () => {
  it("renders people as avatar fallbacks without a visible panel title or surface", () => {
    const { container } = render(
      <StakeholderOverview
        client="Alibaba Group"
        createdBy="Kingsley Ifijeh"
        leadPlanner="Ada Okafor"
      />,
    );

    const region = screen.getByRole("region", {
      name: "Stakeholder ownership",
    });

    expect(screen.queryByRole("heading")).toBeNull();
    expect(region.className).not.toContain("border");
    expect(region.className).not.toContain("bg-surface");
    expect(container.querySelectorAll('[data-slot="avatar"]')).toHaveLength(2);
    expect(screen.getByText("AO")).toBeTruthy();
    expect(screen.getByText("KI")).toBeTruthy();
    expect(
      screen.getByText("All stakeholder roles are assigned."),
    ).toBeTruthy();
  });

  it("uses a neutral avatar placeholder and warning copy for missing people", () => {
    render(
      <StakeholderOverview
        client="Alibaba Group"
        createdBy="Kingsley Ifijeh"
        leadPlanner={null}
      />,
    );

    expect(screen.getByText("Not assigned").className).toContain(
      "text-warning",
    );
    expect(
      screen.getByText(
        "1 role is unassigned — assign an owner so responsibility is clear.",
      ),
    ).toBeTruthy();
  });
});
