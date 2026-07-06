import { fireEvent, render, screen } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { OnboardingClientSetup } from "./onboarding-client-setup";
import { OnboardingTeamSetup } from "./onboarding-team-setup";

const addTeamMember = vi.fn();
const addClientContact = vi.fn();

vi.mock("../services/onboarding.service", () => ({
  useOnboardingTeamMembers: () => ({
    data: [
      {
        id: "owner",
        firstName: "Amina",
        lastName: "Okafor",
        email: "amina@example.com",
        role: "ORG_ADMIN",
      },
    ],
  }),
  useAddOnboardingTeamMemberMutation: () => ({
    isPending: false,
    mutate: addTeamMember,
  }),
}));

vi.mock(
  "../../organization/services/organization-client-contact.service",
  () => ({
    useOrganizationClientContacts: () => ({ data: [] }),
    useAddOrganizationClientContactMutation: () => ({
      isPending: false,
      mutate: addClientContact,
    }),
  }),
);

describe("onboarding people setup", () => {
  beforeEach(() => {
    addTeamMember.mockReset();
    addClientContact.mockReset();
  });

  it("adds an organization team member during onboarding", () => {
    render(<OnboardingTeamSetup />);

    fireEvent.change(screen.getByPlaceholderText("First name"), {
      target: { value: "Tobi" },
    });
    fireEvent.change(screen.getByPlaceholderText("Last name"), {
      target: { value: "Adeyemi" },
    });
    fireEvent.change(screen.getByPlaceholderText("Work email"), {
      target: { value: "TOBI@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add team member" }));

    expect(addTeamMember).toHaveBeenCalledWith(
      {
        firstName: "Tobi",
        lastName: "Adeyemi",
        email: "tobi@example.com",
      },
      expect.any(Object),
    );
  });

  it("adds a reusable organization client contact during onboarding", () => {
    render(<OnboardingClientSetup />);

    fireEvent.change(screen.getByPlaceholderText("Contact name"), {
      target: { value: "Nora James" },
    });
    fireEvent.change(screen.getByPlaceholderText("Email address"), {
      target: { value: "NORA@example.com" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Add client contact" }));

    expect(addClientContact).toHaveBeenCalledWith(
      {
        name: "Nora James",
        email: "nora@example.com",
        role: "Executive sponsor",
      },
      expect.any(Object),
    );
  });
});
