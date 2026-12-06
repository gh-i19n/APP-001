import {
  buildPackagePlanningModel,
  wouldCreatePackageDependencyCycle,
} from "@/features/delivery-packages/utilities/package-planning-model";
import type { DeliveryPackage } from "@eventorch/api/contracts/coordination-commercial";
import { describe, expect, it } from "vitest";

/**
 * Creates the smallest complete delivery package fixture the planning model
 * needs. Tests can override only the fields that drive a specific inference.
 */
function packageFixture(overrides: Partial<DeliveryPackage>): DeliveryPackage {
  return {
    id: "pkg",
    version: 1,
    packageCode: "PKG-1",
    name: "Package",
    outcome: "",
    scope: "",
    deliveryStrategy: "EXTERNAL",
    lifecycleStatus: "PLANNED",
    health: "ON_TRACK",
    healthReason: null,
    reviewFeedback: null,
    budgetTreatment: "CONTROLLED_BUDGET",
    reportingCategory: null,
    sourceType: "manual",
    sourceReference: null,
    targetStartDate: null,
    targetEndDate: null,
    scheduleWindow: "PRE_EVENT",
    packageTeam: [],
    allocations: [],
    serviceEngagements: [],
    deliverables: [],
    tasks: [],
    decisions: [],
    dependencies: [],
    attention: {
      state: "CLEAR",
      totalTasks: 0,
      completedTasks: 0,
      inProgressTasks: 0,
      blockedTasks: 0,
      unassignedTasks: 0,
      nextAction: "Define the first delivery task.",
      items: [],
    },
    deletable: false,
    readyToAccept: false,
    ...overrides,
  };
}

describe("buildPackagePlanningModel", () => {
  // Keyword-based dependency suggestions were removed on purpose (ac032cc6,
  // ADR-034): suggestions now come only from the server's evidence-backed
  // review, never from package-name signals.
  it("does not infer package dependencies from event-planning keywords", () => {
    const model = buildPackagePlanningModel(
      [
        packageFixture({
          id: "branding",
          name: "Branding, compliance, and readiness controls",
          outcome: "Approved brand environment and governance controls.",
        }),
        packageFixture({
          id: "registration",
          name: "Delegate registration and arrival",
          outcome: "Delegate registration, arrival flow, and guest support.",
        }),
      ],
      [],
      new Date("2027-03-01T00:00:00"),
    );

    expect(model.suggestedDependencies).not.toContainEqual(
      expect.objectContaining({
        predecessorPackageId: "branding",
        successorPackageId: "registration",
      }),
    );
    expect(model.suggestedDependencies).toEqual([]);
  });

  it("does not suggest a duplicate when the dependency already exists", () => {
    const model = buildPackagePlanningModel(
      [
        packageFixture({
          id: "venue",
          name: "Venue, catering, and hospitality operations",
        }),
        packageFixture({
          id: "production",
          name: "Plenary production and broadcast",
        }),
      ],
      [
        {
          id: "dep-1",
          version: 1,
          predecessorPackageId: "venue",
          successorPackageId: "production",
          ownerPackageMemberId: null,
          dependencyType: "FS",
          lagDays: 0,
          blocking: true,
          criticality: "HIGH",
          status: "ACTIVE",
          reason: null,
        },
      ],
      new Date("2027-03-01T00:00:00"),
    );

    expect(model.suggestedDependencies).toHaveLength(0);
  });

  it("never resurfaces an accepted suggestion after its dependency is waived", () => {
    const model = buildPackagePlanningModel(
      [
        packageFixture({
          id: "venue",
          name: "Venue, catering, and hospitality operations",
        }),
        packageFixture({
          id: "production",
          name: "Plenary production and broadcast",
        }),
      ],
      [
        {
          id: "handled-suggestion",
          version: 2,
          predecessorPackageId: "venue",
          successorPackageId: "production",
          ownerPackageMemberId: null,
          dependencyType: "FS",
          lagDays: 0,
          blocking: true,
          criticality: "HIGH",
          status: "WAIVED",
          reason: "Planner accepted and later waived this relationship.",
        },
      ],
      new Date("2027-03-01T00:00:00"),
    );

    expect(model.suggestedDependencies).toHaveLength(0);
  });

  it("avoids suggestions that run backward against scheduled dates", () => {
    const model = buildPackagePlanningModel(
      [
        packageFixture({
          id: "venue",
          name: "Venue, catering, and hospitality operations",
          targetStartDate: "2027-03-10",
          targetEndDate: "2027-03-12",
        }),
        packageFixture({
          id: "production",
          name: "Plenary production and broadcast",
          targetStartDate: "2027-03-01",
          targetEndDate: "2027-03-04",
        }),
      ],
      [],
      new Date("2027-03-01T00:00:00"),
    );

    expect(model.suggestedDependencies).toHaveLength(0);
  });
});

describe("wouldCreatePackageDependencyCycle", () => {
  const dependency = {
    id: "dep-1",
    version: 1,
    predecessorPackageId: "package-a",
    successorPackageId: "package-b",
    ownerPackageMemberId: null,
    dependencyType: "FS" as const,
    lagDays: 0,
    blocking: true,
    criticality: "HIGH",
    status: "SATISFIED" as const,
    reason: null,
  };

  it("rejects a reverse edge when a non-waived path already exists", () => {
    expect(
      wouldCreatePackageDependencyCycle([dependency], "package-b", "package-a"),
    ).toBe(true);
  });

  it("allows reuse of a path after its dependency is waived", () => {
    expect(
      wouldCreatePackageDependencyCycle(
        [{ ...dependency, status: "WAIVED" }],
        "package-b",
        "package-a",
      ),
    ).toBe(false);
  });
});
