import { fireEvent, render, screen } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import { ClientContactPicker } from "@/features/organization/components/client-contact-picker";

describe("ClientContactPicker", () => {
  it("adds a normalized client contact", () => {
    const onChange = vi.fn();
    render(<ClientContactPicker value={[]} onChange={onChange} />);

    fireEvent.change(screen.getByPlaceholderText("Contact name"), {
      target: { value: "  Ada Client  " },
    });
    fireEvent.change(screen.getByPlaceholderText("Email address"), {
      target: { value: "  ADA@EXAMPLE.COM  " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add contact" }));

    expect(onChange).toHaveBeenCalledWith([
      {
        name: "Ada Client",
        email: "ada@example.com",
        role: "Read-only observer",
      },
    ]);
  });

  it("rejects duplicate email addresses", () => {
    const onChange = vi.fn();
    render(
      <ClientContactPicker
        value={[
          {
            name: "Ada Client",
            email: "ada@example.com",
            role: "Budget approver",
          },
        ]}
        onChange={onChange}
      />,
    );

    fireEvent.change(screen.getByPlaceholderText("Contact name"), {
      target: { value: "Ada Again" },
    });
    fireEvent.change(screen.getByPlaceholderText("Email address"), {
      target: { value: "ADA@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add contact" }));

    expect(
      screen.getByText("This client contact has already been added."),
    ).toBeInTheDocument();
    expect(onChange).not.toHaveBeenCalled();
  });
});
