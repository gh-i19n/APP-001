export const queryKeyRegistry = {
  events: {
    all: ["events"] as const,
    list: (parameters?: Record<string, string>) =>
      ["events", "list", parameters] as const,
    portfolioSnapshot: (asOf: string) =>
      ["events", "portfolio-snapshot", asOf] as const,
    detail: (identifier: string) => ["events", identifier] as const,
    dashboard: (identifier: string) =>
      ["events", identifier, "dashboard"] as const,
    plannerBlueprint: (identifier?: string) =>
      ["events", "planner-blueprint", identifier ?? "latest"] as const,
    graph: (identifier: string) => ["events", identifier, "graph"] as const,
    stageReadiness: (identifier: string, stage: string) =>
      ["events", identifier, "stage-readiness", stage] as const,
    criticalPath: (identifier: string) =>
      ["events", identifier, "critical-path"] as const,
    audit: (identifier: string) => ["events", identifier, "audit"] as const,
  },

  planning: {
    snapshot: (eventId: string) => ["planning", eventId, "snapshot"] as const,
    services: (eventId: string) => ["planning", eventId, "services"] as const,
    serviceDetail: (eventId: string, serviceId: string) =>
      ["planning", eventId, "services", serviceId] as const,
    dependencies: (eventId: string) =>
      ["planning", eventId, "dependencies"] as const,
    budget: (eventId: string) => ["planning", eventId, "budget"] as const,
    budgetEstimate: (eventId: string) =>
      ["planning", eventId, "budget", "estimate"] as const,
    pendingEstimateImport: (eventId: string) =>
      ["planning", eventId, "budget", "pending-import"] as const,
    financialControl: (eventId: string) =>
      ["planning", eventId, "financial-control"] as const,
    commercialGuardrail: (eventId: string) =>
      ["planning", eventId, "commercial-guardrail"] as const,
    coordinationCommercialWorkspace: (eventId: string) =>
      ["planning", eventId, "coordination-commercial-workspace"] as const,
    coordinationCommercialPackageWorkspace: (eventId: string, packageId: string) =>
      ["planning", eventId, "coordination-commercial-workspace", packageId] as const,
    procurement: (eventId: string) =>
      ["planning", eventId, "procurement"] as const,
    risks: (eventId: string) => ["planning", eventId, "risks"] as const,
    deliverables: (eventId: string) =>
      ["planning", eventId, "deliverables"] as const,
    reviewItems: (eventId: string) => ["planning", eventId, "review"] as const,
    issues: (eventId: string) => ["planning", eventId, "issues"] as const,
    tools: (eventId: string) => ["planning", eventId, "tools"] as const,
    toolsByCapability: (eventId: string, capability: string) =>
      ["planning", eventId, "tools", capability] as const,
    approvals: (eventId: string) => ["planning", eventId, "approvals"] as const,
    conceptReview: (eventId: string) =>
      ["planning", eventId, "concept-review"] as const,
    conceptReopenImpact: (eventId: string) =>
      ["planning", eventId, "concept-reopen-impact"] as const,
    controlCentre: (eventId: string) =>
      ["planning", eventId, "control-centre"] as const,
    closeoutChecklist: (eventId: string) =>
      ["planning", eventId, "closeout-checklist"] as const,
    authorizationAudit: (eventId: string) =>
      ["planning", eventId, "authorization-audit"] as const,
    documents: (eventId: string) => ["planning", eventId, "documents"] as const,
  },

  providers: {
    all: ["providers"] as const,
    search: (parameters?: Record<string, string>) =>
      ["providers", "search", parameters] as const,
    detail: (providerId: string) => ["providers", providerId] as const,
    discovery: (parameters: Record<string, string>) =>
      ["providers", "discovery", parameters] as const,
  },

  tasks: {
    list: (eventIdentifier: string) => ["tasks", eventIdentifier] as const,
    detail: (eventIdentifier: string, taskIdentifier: string) =>
      ["tasks", eventIdentifier, taskIdentifier] as const,
  },

  resources: {
    all: (organizationIdentifier: string) =>
      ["resources", organizationIdentifier] as const,
    eventResources: (eventIdentifier: string) =>
      ["resources", "event", eventIdentifier] as const,
    conflicts: (eventIdentifier: string) =>
      ["resources", "conflicts", eventIdentifier] as const,
  },

  actors: {
    eventActors: (eventIdentifier: string) =>
      ["actors", eventIdentifier] as const,
  },

  notifications: {
    all: () => ["notifications"] as const,
    list: (page = 0, size = 8, unreadOnly = false) =>
      ["notifications", "list", page, size, unreadOnly] as const,
  },

  collaboration: {
    myWork: (eventId: string) => ["collaboration", eventId, "my-work"] as const,
    myWorkOrg: () => ["collaboration", "org", "my-work"] as const,
    myIssuesOrg: () => ["collaboration", "org", "my-issues"] as const,
    unassignedIssuesOrg: () =>
      ["collaboration", "org", "unassigned-issues"] as const,
    tasks: (eventId: string, stage: string) =>
      ["collaboration", eventId, "tasks", stage] as const,
    comments: (eventId: string, contextType: string, contextId: string) =>
      ["collaboration", eventId, "comments", contextType, contextId] as const,
    activity: (eventId: string) =>
      ["collaboration", eventId, "activity"] as const,
    packageCollaboration: (eventId: string, packageId: string) =>
      ["collaboration", eventId, "package", packageId] as const,
    packageLeadership: (eventId: string, packageId: string) =>
      ["collaboration", eventId, "leadership", packageId] as const,
    packageTeam: (eventId: string, packageId: string) =>
      ["collaboration", eventId, "team", packageId] as const,
    notifications: (eventId: string) =>
      ["collaboration", eventId, "notifications"] as const,
  },

  corporate: {
    all: ["corporate-planning"] as const,
    detail: (planId: string) => ["corporate-planning", "plan", planId] as const,
    generatedPlan: (planId: string) =>
      ["corporate-planning", "generated-plan", planId] as const,
    coordinationProposalStatus: (planId: string) =>
      ["corporate-planning", "coordination-proposal-status", planId] as const,
    coordinationProposal: (planId: string) =>
      ["corporate-planning", "coordination-proposal", planId] as const,
    dashboardSnapshotByPlan: (planId: string) =>
      ["corporate-planning", "dashboard-snapshot", "plan", planId] as const,
    dashboardSnapshotByEvent: (eventId: string) =>
      ["corporate-planning", "dashboard-snapshot", "event", eventId] as const,
    readiness: (planId: string) =>
      ["corporate-planning", "readiness", planId] as const,
    capabilities: (planId: string) =>
      ["corporate-planning", "capabilities", planId] as const,
    services: (planId: string) =>
      ["corporate-planning", "services", planId] as const,
    dependencies: (planId: string) =>
      ["corporate-planning", "dependencies", planId] as const,
    risks: (planId: string) => ["corporate-planning", "risks", planId] as const,
    missingFields: (planId: string) =>
      ["corporate-planning", "missing-fields", planId] as const,
    planningIssues: (eventId: string) =>
      ["corporate-planning", "planning-issues", eventId] as const,
    openItemRiskConversions: (planId: string) =>
      ["corporate-planning", "open-item-risk-conversions", planId] as const,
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
    capabilityCatalog: (planId: string, capability: string) =>
      ["corporate-planning", "capability-catalog", planId, capability] as const,
    capabilityCatalogList: (planId: string) =>
      ["corporate-planning", "capability-catalog-list", planId] as const,
    audience: (planId: string) =>
      ["corporate-planning", "audience", planId] as const,
    issueEscalation: (issueId: string) =>
      ["corporate-planning", "issue-escalation", issueId] as const,
    teamMembers: (eventId: string) =>
      ["corporate-planning", "team-members", eventId] as const,
    workspaceInvitations: (eventId: string) =>
      ["corporate-planning", "workspace-invitations", eventId] as const,
    clientContacts: (eventId: string) =>
      ["corporate-planning", "client-contacts", eventId] as const,
    issueBlastRadius: (eventId: string, issueId: string) =>
      ["corporate-planning", "issue-blast-radius", eventId, issueId] as const,
  },

  organizations: {
    detail: (organizationIdentifier: string) =>
      ["organizations", organizationIdentifier] as const,
    users: (organizationIdentifier: string) =>
      ["organizations", organizationIdentifier, "users"] as const,
    members: () => ["organizations", "members"] as const,
    notificationPreferences: () =>
      ["organizations", "notification-preferences"] as const,
  },

  users: {
    me: () => ["users", "me"] as const,
  },
} as const;

export { queryKeyRegistry as queryKeys };
