import { PlanningInitializationControl } from "@/features/concept/components/planning-initialization-control";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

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

  it("uses proposal status without exposing proposal and commit as separate chores", () => {
    const onInitialize = vi.fn();
    const { rerender } = render(
      <PlanningInitializationControl
        conceptApproved
        hasWorkspace={false}
        initializing={false}
        onInitialize={onInitialize}
        proposalState="NONE"
      />,
    );

    expect(
      screen.getByRole("button", { name: "Generate workstream and services" }),
    ).toBeEnabled();

    rerender(
      <PlanningInitializationControl
        conceptApproved
        hasWorkspace={false}
        initializing={false}
        onInitialize={onInitialize}
        proposalState="READY"
      />,
    );

    expect(
      screen.getByRole("button", { name: "Update workstreams from proposal" }),
    ).toBeEnabled();

    rerender(
      <PlanningInitializationControl
        conceptApproved
        hasWorkspace
        initializing={false}
        onInitialize={onInitialize}
        proposalState="STALE"
      />,
    );

    expect(
      screen.getByRole("button", { name: "Update from approved Concept" }),
    ).toBeEnabled();
  });

  it("disables the handoff action while the workstreams are up to date", () => {
    render(
      <PlanningInitializationControl
        conceptApproved
        hasWorkspace
        initializing={false}
        onInitialize={vi.fn()}
        proposalState="COMMITTED"
      />,
    );

    expect(
      screen.getByRole("button", { name: "Workstreams up to date" }),
    ).toBeDisabled();
  });

  // The regression behind the dead "Update from budget" action: lanes generated
  // from a budget that has since changed must be regenerable, even though the
  // Concept baseline they came from is untouched.
  it("enables the handoff action when the budget changed after generation", () => {
    render(
      <PlanningInitializationControl
        conceptApproved
        hasWorkspace
        initializing={false}
        onInitialize={vi.fn()}
        proposalState="BUDGET_CHANGED"
      />,
    );

    expect(
      screen.getByRole("button", { name: "Update workstreams from budget" }),
    ).toBeEnabled();
  });
});
