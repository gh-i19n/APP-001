import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PlanningInitializationControl } from "./planning-initialization-control";

describe("PlanningInitializationControl", () => {
  it("stays hidden until both planning artifacts are generated", () => {
    const { rerender } = render(
      <PlanningInitializationControl
        understandingGenerated
        bigIdeaGenerated={false}
        hasWorkspace={false}
        initializing={false}
        onInitialize={vi.fn()}
      />,
    );

    expect(
      screen.queryByRole("button", {
        name: "Generate workstream and services",
      }),
    ).not.toBeInTheDocument();

    rerender(
      <PlanningInitializationControl
        understandingGenerated
        bigIdeaGenerated
        hasWorkspace={false}
        initializing={false}
        onInitialize={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", {
        name: "Generate workstream and services",
      }),
    ).toBeEnabled();
  });

  it("does not require approval state to initialize the workspace", () => {
    const onInitialize = vi.fn();
    render(
      <PlanningInitializationControl
        understandingGenerated
        bigIdeaGenerated
        hasWorkspace={false}
        initializing={false}
        onInitialize={onInitialize}
      />,
    );

    fireEvent.click(
      screen.getByRole("button", {
        name: "Generate workstream and services",
      }),
    );

    expect(onInitialize).toHaveBeenCalledOnce();
  });

  it("can remain available on the services page without generated artifacts", () => {
    render(
      <PlanningInitializationControl
        alwaysAvailable
        understandingGenerated={false}
        bigIdeaGenerated={false}
        hasWorkspace={false}
        initializing={false}
        onInitialize={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", {
        name: "Generate workstream and services",
      }),
    ).toBeEnabled();
  });
});
