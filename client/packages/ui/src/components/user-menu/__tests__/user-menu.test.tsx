import { describe, expect, it, render, screen } from "@eventorch/test-utils";
import { UserMenu } from "../index";

describe("UserMenu", () => {
  it("uses an accessible button trigger and falls back to derived initials", () => {
    render(<UserMenu name="Kemi Ibrahim" onLogout={() => undefined} />);

    const trigger = screen.getByRole("button", {
      name: "Open user menu for Kemi Ibrahim",
    });

    expect(trigger).toBeTruthy();
    expect(trigger.textContent).toContain("KI");
    expect(trigger.querySelector("img")).toBeNull();
  });
});
