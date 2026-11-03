import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import type {
  CommercialLedgerEntryType,
  CoordinationCommercialPackageWorkspace,
  CoordinationCommercialWorkspace,
  CoordinationDependencySuggestion,
  DependencyHandoffInput,
  ReviewDependencyInput,
  CoordinationDependencySuggestionSet,
  CreateDeliveryPackageInput,
  DeliveryPackageStatus,
  DeliveryPackageTemplateContents,
  DeliveryStrategy,
  PackageBudgetTreatment,
  PackageDependencyStatus,
  PackageDependencyType,
  PackageHealth,
  PackageScheduleWindow,
  PackageTeamRole,
  ServiceDependency,
} from "@eventorch/api/contracts/coordination-commercial";
import type {
  CoordinationProposalStatusResponse,
  PlanningPlanGeneration,
} from "@eventorch/api/contracts/corporate-planning";
import type { ApiResponse } from "@eventorch/api/contracts/orchestration";
import { unwrapApiData as unwrap } from "@eventorch/api/responses";

/** Distinguishes an absent package from a recoverable workspace load failure. */
export class PackageWorkspaceNotFoundError extends Error {
  constructor() {
    super("This package was not found in the selected event.");
    this.name = "PackageWorkspaceNotFoundError";
  }
}
export class DeliveryPackagesPlanningService {
  constructor(private readonly http: HttpAdapter) {}

  /** Loads the package-centred Coordination workspace introduced by ADR-020. */
  async getCoordinationCommercialWorkspace(
    eventId: string,
  ): Promise<CoordinationCommercialWorkspace> {
    const response = await this.http.get<
      ApiResponse<CoordinationCommercialWorkspace>
    >(`/api/v1/events/${eventId}/coordination/workspace`);
    return unwrap(response?.data, "Unable to load the Coordination workspace.");
  }

  /** Loads only one package workspace and its related handoffs. */
  async getCoordinationCommercialPackageWorkspace(
    eventId: string,
    packageId: string,
  ): Promise<CoordinationCommercialPackageWorkspace> {
    const response = await this.http.get<
      ApiResponse<CoordinationCommercialPackageWorkspace>
    >(`/api/v1/events/${eventId}/coordination/packages/${packageId}/workspace`);
    if (response?.status === 404) throw new PackageWorkspaceNotFoundError();
    return unwrap(response?.data, "Unable to load the package workspace.");
  }

  /** Creates one accountable delivery outcome from approved Concept scope. */
  async createDeliveryPackage(
    eventId: string,
    input: CreateDeliveryPackageInput,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages`,
      input,
    );
    return unwrap(response?.data, "Unable to create the delivery package.");
  }

  /** Completes an older template package without creating a duplicate package. */
  async applyDeliveryPackageTemplateContents(
    eventId: string,
    packageId: string,
    input: DeliveryPackageTemplateContents,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/template-contents`,
      input,
    );
    return unwrap(response?.data, "Unable to complete the package setup.");
  }

  /** Adds an event-team member to one defined package responsibility. */
  async addPackageTeamMember(
    eventId: string,
    packageId: string,
    input: {
      readonly teamMemberId: string;
      readonly role: PackageTeamRole;
      readonly responsibility: string;
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/team`,
      input,
    );
    return unwrap(
      response?.data,
      "Unable to add this person to the package team.",
    );
  }

  /** Advances the package's business lifecycle after backend readiness checks. */
  async transitionDeliveryPackage(
    eventId: string,
    packageId: string,
    status: DeliveryPackageStatus,
    note?: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(`/api/v1/events/${eventId}/coordination/packages/${packageId}/status`, {
      status,
      note,
    });
    return unwrap(response?.data, "Unable to change the package status.");
  }

  /** Cancels package work with an auditable reason while preserving its records. */
  async cancelDeliveryPackage(
    eventId: string,
    packageId: string,
    reason: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/cancel`,
      { reason },
    );
    return unwrap(response?.data, "Unable to cancel the delivery package.");
  }

  /** Permanently deletes an empty draft after backend history checks pass. */
  async deleteDeliveryPackage(
    eventId: string,
    packageId: string,
  ): Promise<void> {
    await this.http.delete<void>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}`,
    );
  }

  /** Changes risk health without corrupting package lifecycle state. */
  async setDeliveryPackageHealth(
    eventId: string,
    packageId: string,
    health: PackageHealth,
    reason: string | null,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(`/api/v1/events/${eventId}/coordination/packages/${packageId}/health`, {
      health,
      reason,
    });
    return unwrap(response?.data, "Unable to change package health.");
  }

  /** Corrects how an existing package will be delivered and funded. */
  async updateDeliveryPackageSetup(
    eventId: string,
    packageId: string,
    input: {
      readonly deliveryStrategy: DeliveryStrategy;
      readonly budgetTreatment: PackageBudgetTreatment;
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/setup`,
      input,
    );
    return unwrap(response?.data, "Unable to update package setup.");
  }

  /** Updates a package's preparation window without changing its event coverage. */
  async scheduleDeliveryPackage(
    eventId: string,
    packageId: string,
    input: {
      readonly targetStartDate?: string;
      readonly targetEndDate?: string;
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/schedule`,
      input,
    );
    return unwrap(response?.data, "Unable to schedule the delivery package.");
  }

  /** Adds a package-level dependency edge for timeline and blocker views. */
  async createPackageDependency(
    eventId: string,
    input: {
      readonly predecessorPackageId: string;
      readonly handoff?: DependencyHandoffInput;
      readonly successorPackageId: string;
      readonly dependencyType?: PackageDependencyType;
      readonly lagDays?: number;
      readonly blocking?: boolean;
      readonly criticality?: string;
      readonly reason: string;
      readonly ownerPackageMemberId?: string;
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/package-dependencies`,
      input,
    );
    return unwrap(response?.data, "Unable to create the package dependency.");
  }

  async createServiceDependency(
    eventId: string,
    input: {
      readonly predecessorServiceId: string;
      readonly handoff?: DependencyHandoffInput;
      readonly successorServiceId: string;
      readonly blocking?: boolean;
      readonly reason: string;
    },
  ): Promise<ServiceDependency> {
    const response = await this.http.post<ApiResponse<ServiceDependency>>(
      `/api/v1/events/${eventId}/coordination/service-dependencies`,
      input,
    );
    return unwrap(response?.data, "Unable to create the service dependency.");
  }

  async reviewDependency(
    eventId: string,
    input: ReviewDependencyInput,
  ): Promise<void> {
    const { kind, dependencyId, ...body } = input;
    const response = await this.http.patch<ApiResponse<null>>(
      `/api/v1/events/${eventId}/coordination/${kind === "PACKAGE" ? "package-dependencies" : "service-dependencies"}/${dependencyId}/review`,
      body,
    );
    if (response?.data?.status !== "success") {
      throw new Error(
        response?.data?.message ?? "Unable to save the handoff review.",
      );
    }
  }

  async generateCoordinationDependencySuggestions(
    eventId: string,
  ): Promise<CoordinationDependencySuggestionSet> {
    const response = await this.http.post<
      ApiResponse<CoordinationDependencySuggestionSet>
    >(`/api/v1/events/${eventId}/coordination/dependency-suggestions`, {});
    return unwrap(response?.data, "Unable to prepare dependency suggestions.");
  }

  async getCoordinationDependencySuggestions(
    eventId: string,
  ): Promise<CoordinationDependencySuggestionSet> {
    const response = await this.http.get<
      ApiResponse<CoordinationDependencySuggestionSet>
    >(`/api/v1/events/${eventId}/coordination/dependency-suggestions`);
    return unwrap(response?.data, "Unable to load dependency suggestions.");
  }

  async applyCoordinationDependencySuggestions(
    eventId: string,
    suggestions: readonly Pick<
      CoordinationDependencySuggestion,
      "kind" | "predecessorId" | "successorId" | "blocking" | "reason"
    >[],
  ): Promise<void> {
    const response = await this.http.post<ApiResponse<null>>(
      `/api/v1/events/${eventId}/coordination/dependency-suggestions/apply`,
      { suggestions },
    );
    if (response?.data?.status !== "success") {
      throw new Error(
        response?.data?.message ?? "Unable to apply dependency suggestions.",
      );
    }
  }

  async setCoordinationDependencySetupStatus(
    eventId: string,
    status: "DEFERRED" | "IN_PROGRESS" | "COMPLETED",
  ): Promise<void> {
    const response = await this.http.patch<ApiResponse<null>>(
      `/api/v1/events/${eventId}/coordination/dependency-setup`,
      { status },
    );
    if (response?.data?.status !== "success") {
      throw new Error(
        response?.data?.message ?? "Unable to update dependency setup.",
      );
    }
  }

  async setServiceDependencyStatus(
    eventId: string,
    dependencyId: string,
    status: "ACTIVE" | "SATISFIED" | "WAIVED",
  ): Promise<ServiceDependency> {
    const response = await this.http.patch<ApiResponse<ServiceDependency>>(
      `/api/v1/events/${eventId}/coordination/service-dependencies/${dependencyId}/status`,
      { status },
    );
    return unwrap(response?.data, "Unable to update the service dependency.");
  }

  /** Reassigns follow-through for an active dependency in its enabling package. */
  async assignPackageDependencyOwner(
    eventId: string,
    packageId: string,
    dependencyId: string,
    ownerPackageMemberId: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/dependencies/${dependencyId}/owner`,
      { ownerPackageMemberId },
    );
    return unwrap(
      response?.data,
      "Unable to reassign dependency follow-through.",
    );
  }

  /** Opens one dated operational decision inside a package. */
  async createPackageDecision(
    eventId: string,
    packageId: string,
    input: {
      readonly title: string;
      readonly context?: string;
      readonly ownerPackageMemberId: string;
      readonly dueDate: string;
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/decisions`,
      input,
    );
    return unwrap(response?.data, "Unable to open the package decision.");
  }

  /** Reassigns one unresolved package decision. */
  async assignPackageDecisionOwner(
    eventId: string,
    packageId: string,
    decisionId: string,
    ownerPackageMemberId: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/decisions/${decisionId}/owner`,
      { ownerPackageMemberId },
    );
    return unwrap(response?.data, "Unable to reassign the package decision.");
  }

  /** Records or waives an open decision while retaining its explanation. */
  async resolvePackageDecision(
    eventId: string,
    packageId: string,
    decisionId: string,
    action: "decide" | "waive",
    resolution: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/decisions/${decisionId}/${action}`,
      { resolution },
    );
    return unwrap(response?.data, "Unable to resolve the package decision.");
  }

  /** Marks a package dependency active, satisfied, or waived without deleting it. */
  async setPackageDependencyStatus(
    eventId: string,
    dependencyId: string,
    status: PackageDependencyStatus,
    fulfillmentNote?: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/package-dependencies/${dependencyId}/status`,
      { status, ...(fulfillmentNote === undefined ? {} : { fulfillmentNote }) },
    );
    return unwrap(response?.data, "Unable to update the package dependency.");
  }

  /** Reserves one funding source against a delivery package. */
  async allocateDeliveryPackage(
    eventId: string,
    packageId: string,
    input: {
      readonly label: string;
      readonly fundingTreatment: PackageBudgetTreatment;
      readonly amount: number;
      readonly notes?: string;
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/commercial/allocations`,
      input,
    );
    return unwrap(response?.data, "Unable to allocate the package budget.");
  }

  /** Revises one package budget purpose without rewriting financial records. */
  async reviseDeliveryPackageAllocation(
    eventId: string,
    packageId: string,
    allocationId: string,
    input: {
      readonly label: string;
      readonly fundingTreatment: PackageBudgetTreatment;
      readonly amount: number;
      readonly notes?: string;
      readonly reason: string;
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.put<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/commercial/allocations/${allocationId}`,
      input,
    );
    return unwrap(response?.data, "Unable to revise the package budget.");
  }

  /** Appends one immutable commercial fact to the package ledger. */
  async appendPackageLedgerEntry(
    eventId: string,
    packageId: string,
    input: {
      readonly packageAllocationId?: string;
      readonly serviceEngagementId?: string;
      readonly parentEntryId?: string;
      readonly entryType: CommercialLedgerEntryType;
      readonly status?: "DRAFT" | "PENDING_APPROVAL" | "APPROVED" | "POSTED";
      readonly amount: number;
      readonly reference?: string;
      readonly description?: string;
      readonly effectiveDate?: string;
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/commercial/ledger`,
      input,
    );
    return unwrap(response?.data, "Unable to record the commercial entry.");
  }

  /** Defines an inspectable package output and its acceptance criteria. */
  async createPackageDeliverable(
    eventId: string,
    packageId: string,
    input: {
      // The provider engagement this output belongs to, when it is a service's
      // deliverable rather than package-level internal work. Optional because an
      // internal-strategy package legitimately owns deliverables with no service.
      readonly serviceEngagementId?: string;
      readonly name: string;
      readonly description?: string;
      readonly acceptanceCriteria: string;
      readonly ownerPackageMemberId: string;
      readonly dueDate?: string;
      // Where this output sits on the event timeline; the backend defaults it to
      // PRE_EVENT if omitted. Shapes how long it may sit before deemed accept.
      readonly timingProfile?: PackageScheduleWindow;
      // When false, this output requires an explicit human sign-off (no
      // auto-accept). Backend default is true.
      readonly deemedAcceptanceEnabled?: boolean;
      // Days from submission before deemed-acceptance; backend default is 5.
      readonly deemedAcceptanceDays?: number;
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/deliverables`,
      input,
    );
    return unwrap(response?.data, "Unable to create the package deliverable.");
  }

  /** Corrects an unfinished package deliverable without changing its lifecycle. */
  async updatePackageDeliverable(
    eventId: string,
    packageId: string,
    deliverableId: string,
    input: {
      readonly serviceEngagementId?: string;
      readonly name: string;
      readonly description?: string;
      readonly acceptanceCriteria: string;
      readonly ownerPackageMemberId: string;
      readonly dueDate?: string;
      readonly timingProfile: PackageScheduleWindow;
      readonly deemedAcceptanceEnabled: boolean;
      readonly deemedAcceptanceDays: number;
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/deliverables/${deliverableId}`,
      input,
    );
    return unwrap(response?.data, "Unable to update the package deliverable.");
  }

  /** Removes one unstarted deliverable from an editable package. */
  async removePackageDeliverable(
    eventId: string,
    packageId: string,
    deliverableId: string,
  ): Promise<void> {
    await this.http.delete(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/deliverables/${deliverableId}`,
    );
  }

  /** Moves preparation of an unfinished output to another package member. */
  async assignPackageDeliverableOwner(
    eventId: string,
    packageId: string,
    deliverableId: string,
    ownerPackageMemberId: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/deliverables/${deliverableId}/owner`,
      { ownerPackageMemberId },
    );
    return unwrap(response?.data, "Unable to reassign the deliverable.");
  }

  /**
   * Records that the provider has handed a deliverable over for review. This
   * starts its deemed-acceptance clock (the backend stamps submittedAt), so an
   * unreviewed output can auto-accept once its window elapses.
   */
  async submitPackageDeliverable(
    eventId: string,
    packageId: string,
    deliverableId: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/deliverables/${deliverableId}/submit`,
      {},
    );
    return unwrap(response?.data, "Unable to submit the deliverable.");
  }

  /** Starts or resumes preparation of an assigned package deliverable. */
  async startPackageDeliverable(
    eventId: string,
    packageId: string,
    deliverableId: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/deliverables/${deliverableId}/start`,
      {},
    );
    return unwrap(response?.data, "Unable to start work on the deliverable.");
  }

  /**
   * Sends a submitted deliverable back for rework with a reason. The backend
   * stops its deemed clock, so a deliverable awaiting changes never auto-accepts.
   */
  async requestPackageDeliverableChanges(
    eventId: string,
    packageId: string,
    deliverableId: string,
    reason: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/deliverables/${deliverableId}/request-changes`,
      { reason },
    );
    return unwrap(
      response?.data,
      "Unable to request changes on the deliverable.",
    );
  }

  /**
   * Waives a deliverable that is no longer required, with a reason. A waived
   * output counts as "done" for package acceptance without ever being accepted.
   */
  async wavePackageDeliverable(
    eventId: string,
    packageId: string,
    deliverableId: string,
    reason: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/deliverables/${deliverableId}/waive`,
      { reason },
    );
    return unwrap(response?.data, "Unable to waive the deliverable.");
  }

  /** Records explicit acceptance of one inspectable package output. */
  async acceptPackageDeliverable(
    eventId: string,
    packageId: string,
    deliverableId: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/deliverables/${deliverableId}/accept`,
      {},
    );
    return unwrap(response?.data, "Unable to accept the package deliverable.");
  }

  /** Creates a package task owned by an exact active package-team membership. */
  async createPackageTask(
    eventId: string,
    packageId: string,
    input: {
      readonly title: string;
      readonly description?: string;
      readonly priority?: string;
      readonly assignedPackageMemberId?: string;
      readonly dueDate?: string;
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/tasks`,
      input,
    );
    return unwrap(response?.data, "Unable to create the package task.");
  }

  /** Freezes the ready Coordination plan and starts Control in one operation. */
  async handoverCoordination(
    eventId: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/handover`,
      {},
    );
    return unwrap(response?.data, "Unable to move the event into Control.");
  }

  async getCoordinationProposalStatus(
    planId: string,
  ): Promise<CoordinationProposalStatusResponse> {
    const response = await this.http.get<
      ApiResponse<CoordinationProposalStatusResponse>
    >(`/api/v1/planning/plans/${planId}/coordination/proposal/status`);
    return unwrap(
      response?.data,
      "Unable to load Coordination proposal status.",
    );
  }

  async proposeCoordinationPlan(
    planId: string,
  ): Promise<PlanningPlanGeneration> {
    const response = await this.http.post<ApiResponse<PlanningPlanGeneration>>(
      `/api/v1/planning/plans/${planId}/coordination/proposal`,
      {},
    );
    return unwrap(response?.data, "Unable to generate Coordination proposal.");
  }

  async commitCoordinationPlan(
    planId: string,
  ): Promise<PlanningPlanGeneration> {
    const response = await this.http.post<ApiResponse<PlanningPlanGeneration>>(
      `/api/v1/planning/plans/${planId}/coordination/commit`,
      {},
    );
    return unwrap(response?.data, "Unable to commit Coordination proposal.");
  }
}
