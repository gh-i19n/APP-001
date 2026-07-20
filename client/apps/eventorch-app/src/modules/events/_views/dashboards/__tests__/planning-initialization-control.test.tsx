import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { PlanningInitializationControl } from "../planning-initialization-control";

describe("PlanningInitializationControl", () => {
  it("stays disabled until the client has approved the concept", () => {
    const { rerender } = render(
      <PlanningInitializationControl
        conceptApproved={false}
        hasWorkspace={false}
        initializing={false}
        onInitialize={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", {
        name: "Waiting on the client's approval of the concept",
      }),
    ).toBeDisabled();

    rerender(
      <PlanningInitializationControl
        conceptApproved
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

  it("does not require a Big Idea to become available once the concept is approved", () => {
    const onInitialize = vi.fn();
    render(
      <PlanningInitializationControl
        conceptApproved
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

  it("stays disabled while the concept is unapproved even if a custom label is supplied", () => {
    render(
      <PlanningInitializationControl
        conceptApproved={false}
        hasWorkspace
        initializing={false}
        label="Regenerate plan"
        onInitialize={vi.fn()}
      />,
    );

    expect(
      screen.getByRole("button", {
        name: "Waiting on the client's approval of the concept",
      }),
    ).toBeDisabled();
  });
});
