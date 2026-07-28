import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { WorkstreamServicesModal } from "../workstream-services-modal";

describe("WorkstreamServicesModal", () => {
  it("toggles catalog services and opens custom service creation", () => {
    const onToggle = vi.fn();
    const onCreateService = vi.fn();

    render(
      <WorkstreamServicesModal
        open
        onOpenChange={vi.fn()}
        workstreamName="Production"
        services={[
          {
            slug: "audio-visual",
            name: "Audio visual",
            category: "PRODUCTION",
            priority: "HIGH",
            ownerRole: "Production lead",
            active: false,
            custom: false,
          },
        ]}
        onToggle={onToggle}
        onCreateService={onCreateService}
      />,
    );

    fireEvent.click(screen.getByRole("button", { name: /^Audio visual/ }));
    expect(onToggle).toHaveBeenCalledWith("audio-visual", false);

    fireEvent.click(screen.getByRole("button", { name: "Create service" }));
    expect(onCreateService).toHaveBeenCalledOnce();
  });
});
