/** Stable cache identities owned by this capability. */
export const conceptQueryKeys = {
  planning: {
    reviewItems: (eventId: string) => ["planning", eventId, "review"] as const,

    issues: (eventId: string) => ["planning", eventId, "issues"] as const,

    conceptReview: (eventId: string) =>
      ["planning", eventId, "concept-review"] as const,

    conceptReopenImpact: (eventId: string) =>
      ["planning", eventId, "concept-reopen-impact"] as const,
  },
  corporate: {
    all: ["corporate-planning"] as const,

    detail: (planId: string) => ["corporate-planning", "plan", planId] as const,

    generatedPlan: (planId: string) =>
      ["corporate-planning", "generated-plan", planId] as const,

    readiness: (planId: string) =>
      ["corporate-planning", "readiness", planId] as const,

    missingFields: (planId: string) =>
      ["corporate-planning", "missing-fields", planId] as const,

    planningIssues: (eventId: string) =>
      ["corporate-planning", "planning-issues", eventId] as const,

    bigIdea: (planId: string) =>
      ["corporate-planning", "big-idea", planId] as const,

    briefVersions: (eventId: string) =>
      ["corporate-planning", "brief-versions", eventId] as const,

    fieldMetadata: (eventId: string) =>
      ["corporate-planning", "field-metadata", eventId] as const,

    briefUnderstanding: (planId: string) =>
      ["corporate-planning", "brief-understanding", planId] as const,

    briefUnderstandingReviewStatus: (planId: string) =>
      [
        "corporate-planning",
        "brief-understanding-review-status",
        planId,
      ] as const,

    bigIdeaReviewStatus: (planId: string) =>
      ["corporate-planning", "big-idea-review-status", planId] as const,

    audience: (planId: string) =>
      ["corporate-planning", "audience", planId] as const,

    issueEscalation: (issueId: string) =>
      ["corporate-planning", "issue-escalation", issueId] as const,

    workspaceInvitations: (eventId: string) =>
      ["corporate-planning", "workspace-invitations", eventId] as const,

    issueBlastRadius: (eventId: string, issueId: string) =>
      ["corporate-planning", "issue-blast-radius", eventId, issueId] as const,
  },
} as const;
