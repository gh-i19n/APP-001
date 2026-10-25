import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { AddServiceForm } from "@/features/service-engagements/components/add-service-form";

const capabilities = [
  { id: "RISK_AND_COMPLIANCE", label: "Risk & Compliance" },
  { id: "TEAM_AND_DELIVERY", label: "Team & Delivery" },
];

describe("AddServiceForm", () => {
  it("emits the name, preselected capability, and default priority on submit", async () => {
    const onSubmit = vi.fn();
    render(
      <AddServiceForm
        capabilities={capabilities}
        defaultCapability="RISK_AND_COMPLIANCE"
        saving={false}
        onSubmit={onSubmit}
        onCancel={() => {}}
      />,
    );
    fireEvent.change(screen.getByRole("textbox", { name: /service name/i }), {
      target: { value: "Budget tracking" },
    });
    fireEvent.click(screen.getByRole("button", { name: /add service/i }));
    await waitFor(() => {
      expect(onSubmit).toHaveBeenCalledWith({
        serviceName: "Budget tracking",
        capabilityType: "RISK_AND_COMPLIANCE",
        priority: "MEDIUM",
        category: "OTHER",
        timing: "PRE_EVENT",
        description: null,
        ownerRole: null,
      });
    });
  });

  it("does not submit when the name is blank", async () => {
    const onSubmit = vi.fn();
    render(
      <AddServiceForm
        capabilities={capabilities}
        defaultCapability="RISK_AND_COMPLIANCE"
        saving={false}
        onSubmit={onSubmit}
        onCancel={() => {}}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /add service/i }));
    await waitFor(() => {
      expect(screen.getByText("Service name is required.")).toBeInTheDocument();
    });
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("calls onCancel without submitting", () => {
    const onSubmit = vi.fn();
    const onCancel = vi.fn();
    render(
      <AddServiceForm
        capabilities={capabilities}
        defaultCapability={null}
        saving={false}
        onSubmit={onSubmit}
        onCancel={onCancel}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalled();
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it("disables the submit button while saving", () => {
    render(
      <AddServiceForm
        capabilities={capabilities}
        defaultCapability="RISK_AND_COMPLIANCE"
        saving
        onSubmit={() => {}}
        onCancel={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: /adding/i })).toBeDisabled();
  });
});
