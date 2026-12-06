import { ServiceDeliverablesPanel } from "@/features/procurement/components/rfp-builder/service-deliverables-panel";
import type { PackageDeliverable } from "@eventorch/api/contracts/coordination-commercial";
import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

const deliverable: PackageDeliverable = {
  id: "deliverable-1",
  version: 1,
  serviceEngagementId: null,
  name: "Approved site readiness plan",
  description: null,
  acceptanceCriteria: "Access and safety arrangements are confirmed.",
  status: "DEFINED",
  ownerPackageMemberId: "package-member-owner",
  dueDate: null,
  acceptedAt: null,
  timingProfile: "PRE_EVENT",
  submittedAt: null,
  deemedAcceptanceEnabled: false,
  deemedAcceptanceDays: 5,
  acceptanceMethod: null,
  deemedDeadline: null,
};

const callbacks = {
  onAccept: vi.fn(),
  onEdit: vi.fn(),
  onRequestChanges: vi.fn(),
  onSubmit: vi.fn(),
  onWaive: vi.fn(),
};

describe("ServiceDeliverablesPanel output actions", () => {
  it("shows Mark submitted only to the assigned output owner", () => {
    const { rerender } = render(
      <ServiceDeliverablesPanel
        {...callbacks}
        canAcceptOutputs={false}
        canManageDelivery={false}
        currentPackageMemberId="package-member-owner"
        deliverables={[deliverable]}
        pending={false}
      />,
    );

    expect(screen.getByRole("button", { name: "Mark submitted" })).toBeTruthy();

    rerender(
      <ServiceDeliverablesPanel
        {...callbacks}
        canAcceptOutputs
        canManageDelivery
        currentPackageMemberId="different-package-member"
        deliverables={[deliverable]}
        pending={false}
      />,
    );

    expect(screen.queryByRole("button", { name: "Mark submitted" })).toBeNull();
  });

  it("shows review decisions only to an accepter after submission", () => {
    render(
      <ServiceDeliverablesPanel
        {...callbacks}
        canAcceptOutputs
        canManageDelivery={false}
        currentPackageMemberId="different-package-member"
        deliverables={[{ ...deliverable, status: "SUBMITTED" }]}
        pending={false}
      />,
    );

    expect(screen.getByRole("button", { name: "Accept output" })).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Request changes" }),
    ).toBeTruthy();
    // Waive moved into the deliverable's actions menu (4dfd0992).
    fireEvent.keyDown(
      screen.getByRole("button", {
        name: "Actions for Approved site readiness plan",
      }),
      { key: "Enter" },
    );
    expect(
      screen.getByRole("menuitem", { name: "Waive deliverable" }),
    ).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Mark submitted" })).toBeNull();
  });

  // The menu trigger is named after its deliverable (55a62246).
  it("shows edit only for unfinished deliverables", () => {
    const { rerender } = render(
      <ServiceDeliverablesPanel
        {...callbacks}
        canAcceptOutputs={false}
        canManageDelivery
        currentPackageMemberId="different-package-member"
        deliverables={[deliverable]}
        pending={false}
      />,
    );

    expect(
      screen.getByRole("button", {
        name: "Actions for Approved site readiness plan",
      }),
    ).toBeTruthy();

    rerender(
      <ServiceDeliverablesPanel
        {...callbacks}
        canAcceptOutputs={false}
        canManageDelivery
        currentPackageMemberId="package-member-owner"
        deliverables={[deliverable]}
        pending={false}
      />,
    );

    expect(
      screen.queryByRole("button", {
        name: "Actions for Approved site readiness plan",
      }),
    ).toBeNull();

    rerender(
      <ServiceDeliverablesPanel
        {...callbacks}
        canAcceptOutputs={false}
        canManageDelivery
        currentPackageMemberId="different-package-member"
        deliverables={[{ ...deliverable, status: "SUBMITTED" }]}
        pending={false}
      />,
    );

    expect(
      screen.queryByRole("button", {
        name: "Actions for Approved site readiness plan",
      }),
    ).toBeNull();
  });

  it("reflects the selected event timing on the card", () => {
    render(
      <ServiceDeliverablesPanel
        {...callbacks}
        canAcceptOutputs={false}
        canManageDelivery={false}
        deliverables={[deliverable]}
        engagementNameById={new Map()}
        pending={false}
      />,
    );

    expect(screen.getByText("Before the event")).toBeTruthy();
  });
});
