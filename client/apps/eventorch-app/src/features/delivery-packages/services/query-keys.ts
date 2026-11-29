/** Stable cache identities owned by this capability. */
export const deliveryPackagesQueryKeys = {
  planning: {
    dependencyReview: (eventId: string) =>
      [
        "planning",
        eventId,
        "coordination-commercial-workspace",
        "dependency-review",
      ] as const,
    coordinationCommercialWorkspace: (eventId: string) =>
      ["planning", eventId, "coordination-commercial-workspace"] as const,

    coordinationCommercialPackageWorkspace: (
      eventId: string,
      packageId: string,
    ) =>
      [
        "planning",
        eventId,
        "coordination-commercial-workspace",
        packageId,
      ] as const,

    deliverables: (eventId: string) =>
      ["planning", eventId, "deliverables"] as const,
  },
  corporate: {
    coordinationProposalStatus: (planId: string) =>
      ["corporate-planning", "coordination-proposal-status", planId] as const,

    coordinationProposal: (planId: string) =>
      ["corporate-planning", "coordination-proposal", planId] as const,
  },
} as const;
