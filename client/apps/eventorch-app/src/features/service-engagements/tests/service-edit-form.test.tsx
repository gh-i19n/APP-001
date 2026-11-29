import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";

import {
  NO_DEPENDENCY_VALUE,
  ServiceEditForm,
  UNASSIGNED_CAPABILITY_VALUE,
  buildServiceEditFormSchema,
  toServiceEditFormValues,
  toServiceEditValues,
  type ServiceEditValues,
} from "@/features/service-engagements/components/service-edit-form";

const base: ServiceEditValues = {
  serviceName: "Catering",
  category: "Hospitality",
  description: "",
  riskIfMissing: "",
  status: "IDENTIFIED",
  priority: "MEDIUM",
  timing: "PRE_EVENT",
  capabilityType: "VENUE_AND_PRODUCTION",
  owner: null,
  provider: null,
  scope: null,
  requirements: [],
  deliverables: [],
  acceptanceCriteria: [],
  constraints: [],
  timingDetails: null,
  serviceDependencies: null,
  newDependency: null,
};
const capabilities = [
  { id: "ws1", label: "Hospitality" },
  { id: "ws2", label: "Venue" },
];
const services = [{ id: "svc-venue", label: "Venue setup" }];

describe("ServiceEditForm", () => {
  it("builds the planner field schema including capability", () => {
    const schema = buildServiceEditFormSchema(capabilities);
    const fieldNames = schema.flatMap((section) =>
      section.fields.map((field) => field.name),
    );
    expect(fieldNames).toEqual([
      "status",
      "priority",
      "ownerName",
      "timing",
      "capabilityType",
    ]);
    expect(
      schema
        .flatMap((section) => section.fields)
        .find((field) => field.name === "status"),
    ).toEqual(
      expect.objectContaining({
        label: "Planning decision",
        options: [
          { value: "REQUIRED", label: "Required" },
          { value: "OPTIONAL", label: "Optional" },
          { value: "NOT_APPLICABLE", label: "Not needed" },
          { value: "SCOPED", label: "Definition complete" },
          { value: "NEEDS_REVIEW", label: "Needs review" },
        ],
      }),
    );
    expect(
      schema
        .flatMap((section) => section.fields)
        .find((field) => field.name === "capabilityType")?.options,
    ).toEqual([
      { value: "__UNASSIGNED__", label: "Unassigned" },
      { value: "ws1", label: "Hospitality" },
      { value: "ws2", label: "Venue" },
    ]);
    expect(fieldNames).not.toContain("category");
  });

  it("preserves hidden (non-rendered) field values through the round-trip", () => {
    const preserved = toServiceEditValues(
      toServiceEditFormValues({
        ...base,
        category: "Hospitality",
        capabilityType: "ws-catering",
        description: "Plated dinner for 250.",
      }),
      base,
    );
    expect(preserved.category).toBe("Hospitality");
    expect(preserved.capabilityType).toBe("ws-catering");
    expect(preserved.description).toBe("Plated dinner for 250.");
  });

  const withItems: ServiceEditValues = {
    ...base,
    requirements: [
      {
        id: "r1",
        type: "PLANNING",
        description:
          "Confirm scope and acceptance criteria for Early Adopter Programme.",
        source: "ai",
        priority: "HIGH",
        needsHumanReview: false,
      },
    ],
    deliverables: [
      {
        id: "d1",
        serviceId: null,
        name: "Early Adopter Programme scope confirmed",
        description: null,
        dueDate: null,
        status: "PLANNED",
        phase: "PLANNING",
        dependsOn: [],
      },
    ],
  };

  it("renders each requirement and deliverable as its own input with add controls", () => {
    render(
      <ServiceEditForm
        values={withItems}
        capabilities={capabilities}
        services={services}
        saving={false}
        onSave={() => {}}
        onCancel={() => {}}
      />,
    );
    expect(
      screen.getByDisplayValue(
        "Confirm scope and acceptance criteria for Early Adopter Programme.",
      ),
    ).toBeInTheDocument();
    expect(
      screen.getByDisplayValue("Early Adopter Programme scope confirmed"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /add requirement/i }),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /add deliverable/i }),
    ).toBeInTheDocument();
  });

  it("appends an empty requirement input when Add requirement is clicked", () => {
    render(
      <ServiceEditForm
        values={withItems}
        capabilities={capabilities}
        services={services}
        saving={false}
        onSave={() => {}}
        onCancel={() => {}}
      />,
    );
    const before = screen.getAllByTestId(/^requirements\.\d+\.value$/).length;
    fireEvent.click(screen.getByRole("button", { name: /add requirement/i }));
    const after = screen.getAllByTestId(/^requirements\.\d+\.value$/).length;
    expect(after).toBe(before + 1);
  });

  it("keeps requirements and deliverables as arrays of strings through the round-trip", () => {
    const result = toServiceEditValues(
      toServiceEditFormValues(withItems),
      withItems,
    );
    expect(result.requirements.map((item) => item.description)).toEqual([
      "Confirm scope and acceptance criteria for Early Adopter Programme.",
    ]);
    expect(result.deliverables.map((item) => item.name)).toEqual([
      "Early Adopter Programme scope confirmed",
    ]);
  });

  it("drops blank rows from requirements and deliverables on save", () => {
    const result = toServiceEditValues(
      {
        ...toServiceEditFormSeed(),
        requirements: [{ value: "Real requirement" }, { value: "   " }],
        deliverables: [{ value: "" }, { value: "Real deliverable" }],
      },
      base,
    );
    expect(result.requirements.map((item) => item.description)).toEqual([
      "Real requirement",
    ]);
    expect(result.deliverables.map((item) => item.name)).toEqual([
      "Real deliverable",
    ]);
  });

  it("renders schema fields and emits changed text fields on save", async () => {
    const onSave = vi.fn();
    render(
      <ServiceEditForm
        values={base}
        capabilities={capabilities}
        services={services}
        saving={false}
        onSave={onSave}
        onCancel={() => {}}
      />,
    );
    fireEvent.change(screen.getByLabelText("Owner"), {
      target: { value: "Ops Lead" },
    });
    fireEvent.click(screen.getByRole("button", { name: /save/i }));
    await waitFor(() => {
      expect(onSave).toHaveBeenCalledWith(
        expect.objectContaining({
          owner: expect.objectContaining({ ownerName: "Ops Lead" }),
        }),
      );
    });
    expect(onSave).toHaveBeenCalledWith(
      expect.objectContaining({
        status: "NEEDS_REVIEW",
        owner: expect.objectContaining({ ownerName: "Ops Lead" }),
      }),
    );
  });

  it("explains the selected planning decision in plain language", () => {
    render(
      <ServiceEditForm
        values={{ ...base, status: "SCOPED" }}
        capabilities={capabilities}
        services={services}
        saving={false}
        onSave={() => {}}
        onCancel={() => {}}
      />,
    );
    expect(
      screen.getByText(
        "The planner has filled enough detail for coordination handoff.",
      ),
    ).toBeInTheDocument();
  });

  it("maps the empty workstream option back to null", () => {
    expect(
      toServiceEditValues({
        ...toServiceEditFormSeed(),
        status: "NEEDS_REVIEW",
        capabilityType: UNASSIGNED_CAPABILITY_VALUE,
      }),
    ).toEqual(expect.objectContaining({ capabilityType: null }));
  });

  it("calls onCancel without saving", () => {
    const onSave = vi.fn();
    const onCancel = vi.fn();
    render(
      <ServiceEditForm
        values={base}
        capabilities={capabilities}
        services={services}
        saving={false}
        onSave={onSave}
        onCancel={onCancel}
      />,
    );
    fireEvent.click(screen.getByRole("button", { name: /cancel/i }));
    expect(onCancel).toHaveBeenCalled();
    expect(onSave).not.toHaveBeenCalled();
  });

  it("disables save while saving", () => {
    render(
      <ServiceEditForm
        values={base}
        capabilities={capabilities}
        services={services}
        saving
        onSave={() => {}}
        onCancel={() => {}}
      />,
    );
    expect(screen.getByRole("button", { name: /saving/i })).toBeDisabled();
  });

  it("emits a dependency draft when a service dependency is selected", () => {
    expect(
      toServiceEditValues({
        ...toServiceEditFormSeed(),
        dependencyServiceId: "svc-venue",
        dependencyType: "FS",
        dependencyCriticality: "CRITICAL",
        dependencyReason: "Venue layout must be final first.",
      }).newDependency,
    ).toEqual({
      upstreamServiceId: "svc-venue",
      dependencyType: "FS",
      criticality: "CRITICAL",
      reason: "Venue layout must be final first.",
    });
  });
});

function toServiceEditFormSeed() {
  return {
    serviceName: "Catering",
    category: "Hospitality",
    description: "",
    riskIfMissing: "",
    status: "NEEDS_REVIEW" as const,
    priority: "MEDIUM" as const,
    timing: "PRE_EVENT" as const,
    capabilityType: "VENUE_AND_PRODUCTION",
    ownerRole: "",
    ownerName: "",
    responsibleTeam: "",
    providerName: "",
    scopeKnown: "",
    scopeUnknown: "",
    scopeExcluded: "",
    scopeOpenQuestions: "",
    requirements: [] as { value: string }[],
    deliverables: [] as { value: string }[],
    acceptanceCriteria: [] as { value: string }[],
    constraints: [] as {
      description: string;
      type: string;
      severity: string;
    }[],
    planningStartDate: "",
    requiredByDate: "",
    executionStart: "",
    executionEnd: "",
    dependencyServiceId: NO_DEPENDENCY_VALUE,
    dependencyType: "FS" as const,
    dependencyCriticality: "HIGH" as const,
    dependencyReason: "",
  };
}
