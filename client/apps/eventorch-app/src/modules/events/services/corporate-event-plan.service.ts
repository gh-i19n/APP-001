import { HttpAdapter } from "@/lib/http/http-adapter";
import type { ApiResponse } from "../types/orchestration";
import type {
  AudienceDto,
  BriefUnderstanding,
  BriefIngestionResponse,
  BriefIdentityChoice,
  CorporateEventNormalization,
  CorporateEventPlanResponse,
  CoordinationProposalStatusResponse,
  ConvertOpenItemToRiskInput,
  DependencyEdgeItem,
  EventBigIdea,
  ObjectiveDto,
  ObjectivesDraftDto,
  OpenItemConversionResult,
  PlanImpactPreviewResponse,
  PlanningIssue,
  PlanningIssueEscalationStatus,
  PlanningDashboardSnapshot,
  PlanningPlanGeneration,
  ResolvePlanningIssueResult,
  RiskItem,
  ServiceRequirementItem,
  ServiceTiming,
  CapabilityCatalogResult,
  CapabilityCatalogListResult,
  EventCapability,
  BriefDocumentVersion,
  FieldProvenance,
} from "../types/corporate-planning";
import type { DependencyType } from "../types/orchestration";
import type {
  CoordinationDependencySuggestion,
  CoordinationDependencySuggestionSet,
  ServiceDependency,
} from "../types/coordination-commercial";
import type {
  CommercialGuardrail,
  CoordinationCommercialWorkspace,
  CoordinationCommercialPackageWorkspace,
  CommercialLedgerEntryType,
  CreateDeliveryPackageInput,
  DeliveryPackageTemplateContents,
  DeliveryPackageStatus,
  DeliveryStrategy,
  PackageDependencyStatus,
  PackageDependencyType,
  PackageTeamRole,
  PackageBudgetTreatment,
  PackageHealth,
  PackageScheduleWindow,
  ServiceEngagementStatus,
  ServiceSourcingRoute,
  ServiceDeliverableInput,
} from "../types/coordination-commercial";
import type { ProcurementWorkspace } from "../types/procurement";

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success" && response.data) return response.data;
  throw new Error(response?.message ?? fallback);
};

/** Distinguishes an absent package from a recoverable workspace load failure. */
export class PackageWorkspaceNotFoundError extends Error {
  constructor() {
    super("This package was not found in the selected event.");
    this.name = "PackageWorkspaceNotFoundError";
  }
}

export class CorporateEventPlanService {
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

  /** Loads RFPs, vendor shortlists, and proposal decisions for the event. */
  async getProcurementWorkspace(
    eventId: string,
  ): Promise<ProcurementWorkspace> {
    const response = await this.http.get<ApiResponse<ProcurementWorkspace>>(
      `/api/v1/events/${eventId}/coordination/procurement`,
    );
    return unwrap(response?.data, "Unable to load vendor procurement.");
  }

  /** Prepares an RFP draft beneath one package service need. */
  async createProcurementRfp(
    eventId: string,
    packageId: string,
    engagementId: string,
    input: {
      readonly title: string;
      readonly scope: string;
      readonly evaluationCriteria: string;
      readonly responseDeadline?: string;
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/procurement/packages/${packageId}/service-needs/${engagementId}/rfps`,
      input,
    );
    return unwrap(response?.data, "Unable to prepare the RFP.");
  }

  /** Revises an RFP while it remains a private draft. */
  async updateProcurementRfp(
    eventId: string,
    rfpId: string,
    input: {
      readonly title: string;
      readonly scope: string;
      readonly evaluationCriteria: string;
      readonly responseDeadline?: string;
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}`,
      input,
    );
    return unwrap(response?.data, "Unable to update the RFP.");
  }

  /** Adds a provider-directory vendor to an RFP shortlist. */
  async shortlistRfpVendor(
    eventId: string,
    rfpId: string,
    providerId: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/candidates`,
      { providerId },
    );
    return unwrap(response?.data, "Unable to shortlist the vendor.");
  }

  /** Removes a supplier from the shortlist before an invitation is sent. */
  async removeShortlistedRfpVendor(
    eventId: string,
    rfpId: string,
    candidateId: string,
  ): Promise<void> {
    await this.http.delete(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/candidates/${candidateId}`,
    );
  }

  /** Gives an unanswered RFP a new future response deadline. */
  async extendProcurementRfpDeadline(
    eventId: string,
    rfpId: string,
    responseDeadline: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/response-deadline`,
      { responseDeadline },
    );
    return unwrap(response?.data, "Unable to extend the RFP deadline.");
  }

  /** Opens a prepared RFP for per-supplier invitations. */
  async issueProcurementRfp(
    eventId: string,
    rfpId: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/issue`,
      {},
    );
    return unwrap(response?.data, "Unable to issue the RFP.");
  }

  async inviteRfpCandidate(
    eventId: string,
    rfpId: string,
    candidateId: string,
    recipientEmail: string,
  ): Promise<void> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/candidates/${candidateId}/invite`,
      { recipientEmail },
    );
    unwrap(response?.data, "Unable to send quote request.");
  }

  async revokeRfpCandidateInvitation(
    eventId: string,
    rfpId: string,
    candidateId: string,
  ): Promise<void> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/candidates/${candidateId}/revoke-invitation`,
      {},
    );
    unwrap(response?.data, "Unable to revoke supplier access.");
  }

  /** Records a proposal received from one invited vendor. */
  async recordRfpProposal(
    eventId: string,
    rfpId: string,
    candidateId: string,
    input: {
      readonly amount: number;
      readonly currency: string;
      readonly deliverySummary: string;
      readonly terms?: string;
      readonly validUntil?: string;
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/candidates/${candidateId}/proposal`,
      input,
    );
    return unwrap(response?.data, "Unable to record the vendor proposal.");
  }

  /** Marks one proposal as the planner's preferred recommendation. */
  async recommendRfpProposal(
    eventId: string,
    rfpId: string,
    proposalId: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/proposals/${proposalId}/recommend`,
      {},
    );
    return unwrap(response?.data, "Unable to recommend the proposal.");
  }

  /** Awards the approved proposal and binds its vendor to the service need. */
  async awardRfpProposal(
    eventId: string,
    rfpId: string,
    proposalId: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/procurement/rfps/${rfpId}/proposals/${proposalId}/award`,
      {},
    );
    return unwrap(response?.data, "Unable to award the proposal.");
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

  async generateCoordinationDependencySuggestions(
    eventId: string,
  ): Promise<CoordinationDependencySuggestionSet> {
    const response = await this.http.post<ApiResponse<CoordinationDependencySuggestionSet>>(
      `/api/v1/events/${eventId}/coordination/dependency-suggestions`, {},
    );
    return unwrap(response?.data, "Unable to prepare dependency suggestions.");
  }

  async getCoordinationDependencySuggestions(
    eventId: string,
  ): Promise<CoordinationDependencySuggestionSet> {
    const response = await this.http.get<ApiResponse<CoordinationDependencySuggestionSet>>(
      `/api/v1/events/${eventId}/coordination/dependency-suggestions`,
    );
    return unwrap(response?.data, "Unable to load dependency suggestions.");
  }

  async applyCoordinationDependencySuggestions(
    eventId: string,
    suggestions: readonly Pick<CoordinationDependencySuggestion,
      "kind" | "predecessorId" | "successorId" | "blocking" | "reason">[],
  ): Promise<void> {
    const response = await this.http.post<ApiResponse<null>>(
      `/api/v1/events/${eventId}/coordination/dependency-suggestions/apply`,
      { suggestions },
    );
    if (response?.data?.status !== "success") {
      throw new Error(response?.data?.message ?? "Unable to apply dependency suggestions.");
    }
  }

  async setCoordinationDependencySetupStatus(
    eventId: string,
    status: "DEFERRED" | "IN_PROGRESS" | "COMPLETED",
  ): Promise<void> {
    const response = await this.http.patch<ApiResponse<null>>(
      `/api/v1/events/${eventId}/coordination/dependency-setup`, { status },
    );
    if (response?.data?.status !== "success") {
      throw new Error(response?.data?.message ?? "Unable to update dependency setup.");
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

  /** Opens an external provider relationship beneath the package. */
  async createPackageEngagement(
    eventId: string,
    packageId: string,
    input: {
      readonly name: string;
      readonly brief: string;
      readonly sourcingRoute: ServiceSourcingRoute;
      readonly completionCheck?: string;
      readonly estimatedAmount: number;
      readonly coordinatorPackageMemberId: string;
      readonly targetDeliveryDate?: string;
      readonly scheduleWindow?: PackageScheduleWindow;
      readonly deliverables?: readonly ServiceDeliverableInput[];
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements`,
      input,
    );
    return unwrap(response?.data, "Unable to create the provider engagement.");
  }

  /**
   * Corrects a provider service's descriptive detail in place.
   *
   * Distinct from `transitionPackageEngagement`, which moves the service along
   * its procurement lifecycle. This one only fixes what the record says, so a
   * planner can repair a typo or revise an estimate without cancelling and
   * recreating the service and losing its trail.
   */
  async updatePackageEngagement(
    eventId: string,
    packageId: string,
    engagementId: string,
    input: {
      readonly name: string;
      readonly brief: string;
      readonly sourcingRoute?: ServiceSourcingRoute;
      readonly completionCheck?: string;
      readonly estimatedAmount: number;
      readonly coordinatorPackageMemberId: string;
      readonly targetDeliveryDate?: string;
      readonly scheduleWindow?: PackageScheduleWindow;
      readonly deliverables?: readonly ServiceDeliverableInput[];
    },
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}`,
      input,
    );
    return unwrap(response?.data, "Unable to update the provider service.");
  }

  /** Assigns the package member coordinating a provider service. */
  async assignPackageEngagementCoordinator(
    eventId: string,
    packageId: string,
    engagementId: string,
    coordinatorPackageMemberId: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/coordinator`,
      { coordinatorPackageMemberId },
    );
    return unwrap(response?.data, "Unable to assign the service coordinator.");
  }

  /** Advances the provider relationship independently of package status. */
  async transitionPackageEngagement(
    eventId: string,
    packageId: string,
    engagementId: string,
    status: ServiceEngagementStatus,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<
      ApiResponse<{ readonly id: string }>
    >(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/status`,
      { status },
    );
    return unwrap(response?.data, "Unable to change the provider engagement.");
  }

  async choosePackageEngagementRoute(
    eventId: string, packageId: string, engagementId: string, route: ServiceSourcingRoute,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/sourcing-route`,
      { route },
    );
    return unwrap(response?.data, "Unable to choose the service sourcing route.");
  }

  async confirmPackageEngagementArrangement(
    eventId: string, packageId: string, engagementId: string, reference: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.patch<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/confirm-arrangement`,
      { reference },
    );
    return unwrap(response?.data, "Unable to confirm the service arrangement.");
  }

  async submitDirectBooking(
    eventId: string, packageId: string, engagementId: string,
    providerName: string, amount: number, offer: File,
  ): Promise<{ readonly id: string }> {
    const form = new FormData();
    form.append("providerName", providerName);
    form.append("amount", String(amount));
    form.append("offer", offer);
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/direct-booking/submit`,
      form,
    );
    return unwrap(response?.data, "Unable to submit the direct booking.");
  }

  async decideDirectBooking(
    eventId: string, packageId: string, engagementId: string,
    approved: boolean, reason: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/direct-booking/decision`,
      { approved, reason },
    );
    return unwrap(response?.data, "Unable to review the direct booking.");
  }

  async confirmDirectBooking(
    eventId: string, packageId: string, engagementId: string,
    reference: string, agreement: File,
  ): Promise<{ readonly id: string }> {
    const form = new FormData();
    form.append("reference", reference);
    form.append("agreement", agreement);
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/direct-booking/confirm`,
      form,
    );
    return unwrap(response?.data, "Unable to confirm the direct booking.");
  }

  /** Accepts a delivered provider service against its completion check. */
  async acceptPackageServiceCompletion(
    eventId: string,
    packageId: string,
    engagementId: string,
    completionNote: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/accept-completion`,
      { completionNote },
    );
    return unwrap(response?.data, "Unable to accept service completion.");
  }

  /** Cancels an active provider need while preserving the planner's reason. */
  async cancelPackageEngagement(
    eventId: string,
    packageId: string,
    engagementId: string,
    reason: string,
  ): Promise<{ readonly id: string }> {
    const response = await this.http.post<ApiResponse<{ readonly id: string }>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/service-engagements/${engagementId}/cancel`,
      { reason },
    );
    return unwrap(response?.data, "Unable to cancel the provider service.");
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

  /** Saves the Concept commercial target and ceiling without estimating services. */
  async saveCommercialGuardrail(
    eventId: string,
    input: {
      readonly currency: string;
      readonly targetAmount?: number;
      readonly ceilingAmount: number;
      readonly assumptions?: string;
    },
  ): Promise<CommercialGuardrail> {
    const response = await this.http.put<ApiResponse<CommercialGuardrail>>(
      `/api/v1/events/${eventId}/commercial-guardrail`,
      input,
    );
    return unwrap(response?.data, "Unable to save the commercial guardrail.");
  }

  /** Confirms the commercial boundary for Concept approval. */
  async confirmCommercialGuardrail(
    eventId: string,
  ): Promise<CommercialGuardrail> {
    const response = await this.http.post<ApiResponse<CommercialGuardrail>>(
      `/api/v1/events/${eventId}/commercial-guardrail/confirm`,
      {},
    );
    return unwrap(
      response?.data,
      "Unable to confirm the commercial guardrail.",
    );
  }

  /** Reopens a confirmed Concept authority so an authorized planner can amend it explicitly. */
  async reopenCommercialGuardrail(
    eventId: string,
  ): Promise<CommercialGuardrail> {
    const response = await this.http.post<ApiResponse<CommercialGuardrail>>(
      `/api/v1/events/${eventId}/commercial-guardrail/reopen`,
      {},
    );
    return unwrap(response?.data, "Unable to reopen the commercial guardrail.");
  }

  async getFieldMetadata(eventId: string): Promise<FieldProvenance[]> {
    const response = await this.http.get<ApiResponse<FieldProvenance[]>>(
      `/api/v1/planning/plans/events/${eventId}/field-metadata`,
    );
    return unwrap(response?.data, "Unable to load field provenance.");
  }

  async listBriefVersions(eventId: string): Promise<BriefDocumentVersion[]> {
    const response = await this.http.get<ApiResponse<BriefDocumentVersion[]>>(
      `/api/v1/events/${eventId}/briefs`,
    );
    return unwrap(response?.data, "Unable to load brief versions.");
  }

  async submitBrief(eventId: string, rawText: string, key: string, file?: File): Promise<BriefIngestionResponse> {
    const form = new FormData();
    form.append("rawText", rawText);
    if (file) form.append("file", file);
    const response = await this.http.post<ApiResponse<BriefIngestionResponse>>(
      `/api/v1/events/${eventId}/briefs`, form, { "Idempotency-Key": key },
    );
    return unwrap(response?.data, "Unable to save brief.");
  }

  async latestBriefAttempt(eventId: string): Promise<BriefIngestionResponse | null> {
    const response = await this.http.get<ApiResponse<BriefIngestionResponse | null>>(
      `/api/v1/events/${eventId}/brief-attempts/latest`,
    );
    if (response?.data?.status === "success" && response.data.data == null) return null;
    return unwrap(response?.data, "Unable to check brief progress.");
  }

  async retryBrief(eventId: string, documentId: string, key: string, identityChoice?: BriefIdentityChoice): Promise<BriefIngestionResponse> {
    const response = await this.http.post<ApiResponse<BriefIngestionResponse>>(
      `/api/v1/events/${eventId}/briefs/${documentId}/retry`,
      identityChoice ? { choice: identityChoice } : {}, { "Idempotency-Key": key },
    );
    return unwrap(response?.data, "Unable to retry brief analysis.");
  }

  async getPlan(planId: string): Promise<CorporateEventPlanResponse> {
    const response = await this.http.get<
      ApiResponse<CorporateEventPlanResponse>
    >(`/api/v1/planning/plans/${planId}`);
    return unwrap(response?.data, "Unable to get plan.");
  }

  async generatePlan(planId: string): Promise<PlanningPlanGeneration> {
    const response = await this.http.post<ApiResponse<PlanningPlanGeneration>>(
      `/api/v1/planning/plans/${planId}/generate`,
      {},
    );
    return unwrap(response?.data, "Unable to generate plan.");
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

  async confirmUnderstandingChapter(
    planId: string,
    chapterId: string,
  ): Promise<BriefUnderstanding> {
    const response = await this.http.post<ApiResponse<BriefUnderstanding>>(
      `/api/v1/planning/plans/${planId}/understanding/chapters/${chapterId}/confirm`,
      {},
    );
    if (response?.data?.status === "success" && response.data.data) {
      return response.data.data;
    }
    throw new Error(
      response?.data?.message ?? "Unable to confirm the chapter.",
    );
  }

  /** Records the planner's review of every Brief Understanding chapter. */
  async confirmAllUnderstandingChapters(
    planId: string,
  ): Promise<BriefUnderstanding> {
    const response = await this.http.post<ApiResponse<BriefUnderstanding>>(
      `/api/v1/planning/plans/${planId}/understanding/chapters/confirm-all`,
      {},
    );
    return unwrap(response?.data, "Unable to confirm all chapters.");
  }

  async unconfirmUnderstandingChapter(
    planId: string,
    chapterId: string,
  ): Promise<BriefUnderstanding> {
    const response = await this.http.delete<ApiResponse<BriefUnderstanding>>(
      `/api/v1/planning/plans/${planId}/understanding/chapters/${chapterId}/confirm`,
    );
    if (response?.data?.status === "success" && response.data.data) {
      return response.data.data;
    }
    throw new Error(response?.data?.message ?? "Unable to reopen the chapter.");
  }

  async getBriefUnderstanding(
    planId: string,
  ): Promise<BriefUnderstanding | null> {
    const response = await this.http.get<ApiResponse<BriefUnderstanding>>(
      `/api/v1/planning/plans/${planId}/understanding`,
    );
    if (response?.data?.status === "success") {
      return response.data.data ?? null;
    }
    throw new Error(
      response?.data?.message ?? "Unable to get the Brief Understanding.",
    );
  }

  async createBriefUnderstandingReviewLink(
    planId: string,
    clientEmails: readonly string[],
  ): Promise<{
    batchId: string
    sentCount: number
    failedRecipients: string[]
  }> {
    const response = await this.http.post<
      ApiResponse<{
        batchId: string
        sentCount: number
        failedRecipients: string[]
      }>
    >(`/api/v1/planning/plans/${planId}/understanding/review-link`, {
      clientEmails,
    });
    return unwrap(
      response?.data,
      "Unable to send the brief understanding for review.",
    );
  }

  /**
   * Dismisses an intra-document contradiction (the AI's own draft
   * disagreeing with itself). Brief-drift contradictions — field2 starting
   * with "brief." — are rejected by the backend; those resolve through Open
   * Questions instead.
   */
  async getBriefUnderstandingReviewStatus(
    planId: string,
  ): Promise<
    import("../types/corporate-planning").BriefUnderstandingReviewStatus | null
  > {
    const response = await this.http.get<
      ApiResponse<
        | import("../types/corporate-planning").BriefUnderstandingReviewStatus
        | null
      >
    >(`/api/v1/planning/plans/${planId}/understanding/review-status`);
    if (response?.data?.status !== "success") {
      throw new Error("Unable to load the brief understanding review status.");
    }
    return response.data.data ?? null;
  }

  async getDashboardSnapshotByPlan(
    planId: string,
  ): Promise<PlanningDashboardSnapshot> {
    const response = await this.http.get<
      ApiResponse<PlanningDashboardSnapshot>
    >(`/api/v1/planning/plans/${planId}/dashboard-snapshot`);
    return unwrap(response?.data, "Unable to get planning dashboard snapshot.");
  }

  async getDashboardSnapshotByEvent(
    eventId: string,
  ): Promise<PlanningDashboardSnapshot> {
    const response = await this.http.get<
      ApiResponse<PlanningDashboardSnapshot>
    >(`/api/v1/planning/plans/events/${eventId}/dashboard-snapshot`);
    return unwrap(response?.data, "Unable to get planning dashboard snapshot.");
  }

  async approvePlan(planId: string): Promise<CorporateEventPlanResponse> {
    const response = await this.http.post<
      ApiResponse<CorporateEventPlanResponse>
    >(`/api/v1/planning/plans/${planId}/approve`, {});
    return unwrap(response?.data, "Unable to approve plan.");
  }

  async getServiceRequirements(
    planId: string,
  ): Promise<ServiceRequirementItem[]> {
    const response = await this.http.get<ApiResponse<ServiceRequirementItem[]>>(
      `/api/v1/planning/plans/${planId}/services`,
    );
    return unwrap(response?.data, "Unable to get service requirements.");
  }

  async createServiceRequirement(
    planId: string,
    input: {
      readonly serviceName: string;
      readonly capabilityType: EventCapability | null;
      readonly priority: string;
      readonly category?: string | null;
      readonly timing?: string | null;
      readonly description?: string | null;
      readonly ownerRole?: string | null;
    },
  ): Promise<ServiceRequirementItem> {
    const response = await this.http.post<ApiResponse<ServiceRequirementItem>>(
      `/api/v1/planning/plans/${planId}/services`,
      input,
    );
    return unwrap(response?.data, "Unable to add service.");
  }

  async deleteService(planId: string, serviceId: string): Promise<void> {
    await this.http.delete(
      `/api/v1/planning/plans/${planId}/services/${serviceId}`,
    );
  }

  async duplicateService(
    planId: string,
    serviceId: string,
  ): Promise<{ id: string }> {
    const response = await this.http.post<ApiResponse<{ id: string }>>(
      `/api/v1/planning/plans/${planId}/services/${serviceId}/duplicate`,
      {},
    );
    return unwrap(response?.data, "Unable to duplicate service.");
  }

  async convertOpenItemToRisk(
    planId: string,
    input: ConvertOpenItemToRiskInput,
  ): Promise<OpenItemConversionResult> {
    const response = await this.http.post<
      ApiResponse<OpenItemConversionResult>
    >(
      `/api/v1/planning/plans/${planId}/open-items/${input.sourceType}/${input.sourceId}/convert-to-risk`,
      {
        riskDescription: input.riskDescription ?? null,
        likelihood: input.likelihood,
        impact: input.impact,
        mitigation: input.mitigation ?? null,
        linkedServiceIds: input.linkedServiceIds ?? null,
      },
    );
    return unwrap(response?.data, "Unable to convert open item to risk.");
  }

  async getOpenItemRiskConversions(
    planId: string,
  ): Promise<OpenItemConversionResult[]> {
    const response = await this.http.get<
      ApiResponse<OpenItemConversionResult[]>
    >(`/api/v1/planning/plans/${planId}/open-items/risk-conversions`);
    return unwrap(response?.data, "Unable to load converted open items.");
  }

  async updateServiceRequirement(
    serviceRequirementId: string,
    fields: Record<string, unknown>,
  ): Promise<ServiceRequirementItem> {
    const response = await this.http.patch<ApiResponse<ServiceRequirementItem>>(
      `/api/v1/planning/plans/services/${serviceRequirementId}`,
      fields,
    );
    return unwrap(response?.data, "Unable to update service requirement.");
  }

  async updateServiceRequirementTiming(
    serviceRequirementId: string,
    timing: ServiceTiming,
  ): Promise<ServiceRequirementItem> {
    const response = await this.http.patch<ApiResponse<ServiceRequirementItem>>(
      `/api/v1/planning/plans/services/${serviceRequirementId}/timing`,
      { timing },
    );
    return unwrap(response?.data, "Unable to update service timing.");
  }

  async getDependencyEdges(planId: string): Promise<DependencyEdgeItem[]> {
    const response = await this.http.get<ApiResponse<DependencyEdgeItem[]>>(
      `/api/v1/planning/plans/${planId}/dependencies`,
    );
    return unwrap(response?.data, "Unable to get dependency edges.");
  }

  async getRiskItems(planId: string): Promise<RiskItem[]> {
    const response = await this.http.get<ApiResponse<RiskItem[]>>(
      `/api/v1/planning/plans/${planId}/risks`,
    );
    return unwrap(response?.data, "Unable to get risk items.");
  }

  async getPlanningIssues(eventId: string): Promise<readonly PlanningIssue[]> {
    const response = await this.http.get<ApiResponse<readonly PlanningIssue[]>>(
      `/api/v1/events/${eventId}/planning-issues`,
    );
    return unwrap(response?.data, "Unable to get planning issues.");
  }

  async resolvePlanningIssue(input: {
    readonly eventId: string;
    readonly issueId: string;
    readonly answer: Record<string, unknown>;
    readonly applyToEventDetails?: boolean;
  }): Promise<ResolvePlanningIssueResult> {
    const response = await this.http.post<
      ApiResponse<ResolvePlanningIssueResult>
    >(
      `/api/v1/events/${input.eventId}/planning-issues/${input.issueId}/resolve`,
      {
        answer: input.answer,
        applyToEventDetails: input.applyToEventDetails ?? false,
      },
    );
    return unwrap(response?.data, "Unable to resolve planning issue.");
  }

  /** Approves an answered clarification and applies its proposed plan changes. */
  async approvePlanningIssueAnswer(input: {
    readonly eventId: string;
    readonly issueId: string;
    readonly applyToEventDetails?: boolean;
  }): Promise<ResolvePlanningIssueResult> {
    const response = await this.http.post<
      ApiResponse<ResolvePlanningIssueResult>
    >(
      `/api/v1/events/${input.eventId}/planning-issues/${input.issueId}/approve-answer?applyToEventDetails=${input.applyToEventDetails ?? false}`,
      {},
    );
    return unwrap(
      response?.data,
      "Unable to approve the planning issue answer.",
    );
  }

  /** Rejects an answered clarification and reopens it without changing the plan. */
  async rejectPlanningIssueAnswer(input: {
    readonly eventId: string;
    readonly issueId: string;
  }): Promise<PlanningIssue> {
    const response = await this.http.post<ApiResponse<PlanningIssue>>(
      `/api/v1/events/${input.eventId}/planning-issues/${input.issueId}/reject-answer`,
      {},
    );
    return unwrap(
      response?.data,
      "Unable to reject the planning issue answer.",
    );
  }

  async dismissPlanningIssue(input: {
    readonly eventId: string;
    readonly issueId: string;
  }): Promise<PlanningIssue> {
    const response = await this.http.post<ApiResponse<PlanningIssue>>(
      `/api/v1/events/${input.eventId}/planning-issues/${input.issueId}/dismiss`,
      {},
    );
    return unwrap(response?.data, "Unable to dismiss planning issue.");
  }

  async reopenPlanningIssue(input: {
    readonly eventId: string;
    readonly issueId: string;
  }): Promise<PlanningIssue> {
    const response = await this.http.post<ApiResponse<PlanningIssue>>(
      `/api/v1/events/${input.eventId}/planning-issues/${input.issueId}/reopen`,
      {},
    );
    return unwrap(response?.data, "Unable to reopen planning issue.");
  }

  async assignPlanningIssue(input: {
    readonly eventId: string;
    readonly issueId: string;
    readonly assigneeId: string;
  }): Promise<PlanningIssue> {
    const response = await this.http.put<ApiResponse<PlanningIssue>>(
      `/api/v1/events/${input.eventId}/planning-issues/${input.issueId}/assignee`,
      { assigneeId: input.assigneeId },
    );
    return unwrap(response?.data, "Unable to assign planning issue.");
  }

  async unassignPlanningIssue(input: {
    readonly eventId: string;
    readonly issueId: string;
  }): Promise<PlanningIssue> {
    const response = await this.http.delete<ApiResponse<PlanningIssue>>(
      `/api/v1/events/${input.eventId}/planning-issues/${input.issueId}/assignee`,
    );
    return unwrap(response?.data, "Unable to remove planning issue assignee.");
  }

  async setPlanningIssueDueDate(input: {
    readonly eventId: string;
    readonly issueId: string;
    readonly dueDate: string | null;
  }): Promise<PlanningIssue> {
    const response = await this.http.patch<ApiResponse<PlanningIssue>>(
      `/api/v1/events/${input.eventId}/planning-issues/${input.issueId}/due-date`,
      { dueDate: input.dueDate },
    );
    return unwrap(response?.data, "Unable to set due date.");
  }

  async addPlanningDependency(input: {
    readonly eventId: string;
    readonly data: {
      readonly upstreamServiceId: string;
      readonly downstreamServiceId: string;
      readonly dependencyType: DependencyType;
      readonly isBlocking: boolean;
      readonly lagDays: number;
      readonly critical: boolean;
      readonly reason: string;
    };
  }): Promise<DependencyEdgeItem> {
    const snapshot = await this.getDashboardSnapshotByEvent(input.eventId);
    const response = await this.http.post<ApiResponse<DependencyEdgeItem>>(
      `/api/v1/planning/plans/${snapshot.overview.planId}/dependencies`,
      input.data,
    );
    return unwrap(response?.data, "Unable to create planning dependency.");
  }

  async removePlanningDependency(input: {
    readonly eventId: string;
    readonly dependencyId: string;
  }): Promise<void> {
    const snapshot = await this.getDashboardSnapshotByEvent(input.eventId);
    await this.http.delete<void>(
      `/api/v1/planning/plans/${snapshot.overview.planId}/dependencies/${input.dependencyId}`,
    );
  }

  async lockPlanningSnapshot(input: {
    readonly eventId: string;
    readonly approval: boolean;
    readonly acknowledgeBudgetOverride: boolean;
  }): Promise<CorporateEventPlanResponse> {
    if (!input.approval) {
      throw new Error("Planner approval is required to lock the plan.");
    }
    const snapshot = await this.getDashboardSnapshotByEvent(input.eventId);
    return this.approvePlan(snapshot.overview.planId);
  }

  async getPlanNormalization(
    planId: string,
  ): Promise<CorporateEventNormalization> {
    const response = await this.http.get<
      ApiResponse<CorporateEventNormalization>
    >(`/api/v1/planning/plans/${planId}/normalization`);
    return unwrap(response?.data, "Unable to get plan normalization.");
  }

  async generateBigIdea(planId: string): Promise<EventBigIdea> {
    const response = await this.http.post<ApiResponse<EventBigIdea>>(
      `/api/v1/planning/plans/${planId}/big-idea/generate`,
      {},
    );
    return unwrap(response?.data, "Unable to generate Big Idea.");
  }

  async getBigIdea(planId: string): Promise<EventBigIdea | null> {
    const response = await this.http.get<ApiResponse<EventBigIdea>>(
      `/api/v1/planning/plans/${planId}/big-idea`,
    );
    if (response?.status === 404) return null;
    if (response?.data?.status === "success" && response.data.data) {
      return response.data.data;
    }
    throw new Error(response?.data?.message ?? "Unable to load the Big Idea.");
  }

  async patchBigIdeaDraft(
    planId: string,
    fields: Record<string, unknown>,
  ): Promise<EventBigIdea | null> {
    const response = await this.http.patch<ApiResponse<EventBigIdea>>(
      `/api/v1/planning/plans/${planId}/big-idea/draft`,
      { fields },
    );
    if (response?.data?.status === "success") {
      return response.data.data ?? null;
    }
    throw new Error(
      response?.data?.message ?? "Unable to update the Big Idea.",
    );
  }

  async regenerateBigIdeaSection(
    planId: string,
    sectionKey: string,
  ): Promise<EventBigIdea> {
    const response = await this.http.post<ApiResponse<EventBigIdea>>(
      `/api/v1/planning/plans/${planId}/big-idea/sections/${sectionKey}/regenerate`,
      {},
    );
    return unwrap(response?.data, "Unable to regenerate section.");
  }

  async approveBigIdea(planId: string): Promise<EventBigIdea> {
    const response = await this.http.post<ApiResponse<EventBigIdea>>(
      `/api/v1/planning/plans/${planId}/big-idea/approve`,
      {},
    );
    return unwrap(response?.data, "Unable to approve Big Idea.");
  }

  async createBigIdeaReviewLink(
    planId: string,
    clientEmails: readonly string[],
  ): Promise<{ batchId: string; sentCount: number; failedRecipients: string[] }> {
    const response = await this.http.post<
      ApiResponse<{ batchId: string; sentCount: number; failedRecipients: string[] }>
    >(`/api/v1/planning/plans/${planId}/big-idea/review-link`, {
      clientEmails,
    });
    return unwrap(response?.data, "Unable to send Big Idea for review.");
  }

  async retryBigIdeaReviewDelivery(
    planId: string,
    batchId: string,
    clientEmails: readonly string[],
  ): Promise<{ batchId: string; sentCount: number; failedRecipients: string[] }> {
    const response = await this.http.post<
      ApiResponse<{ batchId: string; sentCount: number; failedRecipients: string[] }>
    >(`/api/v1/planning/plans/${planId}/big-idea/review-link/${batchId}/retry`, {
      clientEmails,
    });
    return unwrap(response?.data, "Unable to retry Big Idea delivery.");
  }

  async getBigIdeaReviewStatus(
    planId: string,
  ): Promise<import("../types/corporate-planning").BigIdeaReviewStatus | null> {
    const response = await this.http.get<
      ApiResponse<
        import("../types/corporate-planning").BigIdeaReviewStatus | null
      >
    >(`/api/v1/planning/plans/${planId}/big-idea/review-status`);
    if (response?.data?.status !== "success") {
      throw new Error("Unable to load Big Idea review status.");
    }
    return response.data.data ?? null;
  }

  async exportBigIdea(planId: string, format: "pdf" | "docx"): Promise<Blob> {
    return this.http.getBlob(
      `/api/v1/planning/plans/${planId}/big-idea/export`,
      { format },
    );
  }

  async exportBriefUnderstanding(
    planId: string,
    format: "pdf" | "docx",
  ): Promise<Blob> {
    return this.http.getBlob(
      `/api/v1/planning/plans/${planId}/understanding/export`,
      { format },
    );
  }

  /** The catalog services one capability offers, with their current plan state. */
  async getCapabilityCatalog(
    planId: string,
    capability: EventCapability,
  ): Promise<CapabilityCatalogResult> {
    const response = await this.http.get<ApiResponse<CapabilityCatalogResult>>(
      `/api/v1/planning/plans/${planId}/catalog/capability/${capability}`,
    );
    return unwrap(response?.data, "Unable to load the capability catalog.");
  }

  /**
   * Every capability with its catalog services.
   *
   * There is no add-a-capability counterpart: the seven headings are fixed and
   * always exist, so this only answers "what can I buy under each?".
   */
  async getCapabilityCatalogList(
    planId: string,
  ): Promise<CapabilityCatalogListResult> {
    const response = await this.http.get<
      ApiResponse<CapabilityCatalogListResult>
    >(`/api/v1/planning/plans/${planId}/catalog/capabilities`);
    return unwrap(response?.data, "Unable to load the capability catalog.");
  }

  async addCatalogService(
    planId: string,
    capability: EventCapability,
    serviceSlug: string,
  ): Promise<void> {
    await this.http.post(
      `/api/v1/planning/plans/${planId}/catalog/capability/${capability}/add/${serviceSlug}`,
      {},
    );
  }

  async removeCatalogService(
    planId: string,
    capability: EventCapability,
    serviceSlug: string,
  ): Promise<void> {
    await this.http.delete(
      `/api/v1/planning/plans/${planId}/catalog/capability/${capability}/remove/${serviceSlug}`,
    );
  }

  async getObjectives(planId: string): Promise<ObjectiveDto[]> {
    const response = await this.http.get<ApiResponse<ObjectiveDto[]>>(
      `/api/v1/planning/plans/${planId}/objectives`,
    );
    return unwrap(response?.data, "Unable to load objectives.");
  }

  async saveObjectives(
    planId: string,
    objectives: ObjectiveDto[],
  ): Promise<ObjectiveDto[]> {
    const response = await this.http.put<ApiResponse<ObjectiveDto[]>>(
      `/api/v1/planning/plans/${planId}/objectives`,
      objectives,
    );
    return unwrap(response?.data, "Unable to save objectives.");
  }

  async getObjectivesDraft(planId: string): Promise<ObjectivesDraftDto | null> {
    const response = await this.http.get<ApiResponse<ObjectivesDraftDto>>(
      `/api/v1/planning/plans/${planId}/objectives/draft`,
    );
    if (response?.status === 404) return null;
    return unwrap(response?.data, "Unable to load the objectives draft.");
  }

  async applyObjectivesDraft(planId: string): Promise<ObjectiveDto[]> {
    const response = await this.http.post<ApiResponse<ObjectiveDto[]>>(
      `/api/v1/planning/plans/${planId}/objectives/draft/apply`,
      {},
    );
    return unwrap(response?.data, "Unable to apply the objectives draft.");
  }

  async dismissObjectivesDraft(planId: string): Promise<void> {
    await this.http.post<ApiResponse<void>>(
      `/api/v1/planning/plans/${planId}/objectives/draft/dismiss`,
      {},
    );
  }

  async getAudience(planId: string): Promise<AudienceDto> {
    const response = await this.http.get<ApiResponse<AudienceDto>>(
      `/api/v1/planning/plans/${planId}/audience`,
    );
    return unwrap(response?.data, "Unable to load audience profile.");
  }

  async updateAudience(planId: string, dto: AudienceDto): Promise<AudienceDto> {
    const response = await this.http.patch<ApiResponse<AudienceDto>>(
      `/api/v1/planning/plans/${planId}/audience`,
      dto,
    );
    return unwrap(response?.data, "Unable to save audience profile.");
  }

  async escalatePlanningIssue(
    eventId: string,
    issueId: string,
    clientEmail: string,
    clientName: string,
  ): Promise<PlanningIssueEscalationStatus> {
    const response = await this.http.post<
      ApiResponse<PlanningIssueEscalationStatus>
    >(`/api/v1/events/${eventId}/planning-issues/${issueId}/escalate`, {
      clientEmail,
      clientName,
    });
    return unwrap(response?.data, "Unable to escalate issue.");
  }

  async getIssueEscalationStatus(
    eventId: string,
    issueId: string,
  ): Promise<PlanningIssueEscalationStatus | null> {
    const response = await this.http.get<
      ApiResponse<PlanningIssueEscalationStatus | null>
    >(`/api/v1/events/${eventId}/planning-issues/${issueId}/escalation-status`);
    if (response?.data?.status === "success") return response.data.data ?? null;
    return null;
  }

  async getIssueBlastRadius(
    eventId: string,
    issueId: string,
  ): Promise<PlanImpactPreviewResponse> {
    const response = await this.http.get<
      ApiResponse<PlanImpactPreviewResponse>
    >(
      `/api/v1/planning/plans/events/${eventId}/issues/${issueId}/blast-radius`,
    );
    return unwrap(response?.data, "Unable to load blast radius.");
  }

  async previewEventImpact(
    eventId: string,
    changedFields: Record<string, unknown>,
  ): Promise<PlanImpactPreviewResponse> {
    const response = await this.http.post<
      ApiResponse<PlanImpactPreviewResponse>
    >(`/api/v1/planning/plans/events/${eventId}/preview-impact`, {
      changedFields,
    });
    return unwrap(response?.data, "Unable to preview impact.");
  }

  async applyEventChanges(
    eventId: string,
    changedFields: Record<string, unknown>,
    previewId?: string,
  ): Promise<PlanningDashboardSnapshot> {
    const response = await this.http.post<
      ApiResponse<PlanningDashboardSnapshot>
    >(`/api/v1/planning/plans/events/${eventId}/apply-changes`, {
      changedFields,
      previewId: previewId ?? null,
      batchId: null,
    });
    return unwrap(response?.data, "Unable to apply changes.");
  }

  async revertEventChanges(
    eventId: string,
    batchId: string,
  ): Promise<PlanningDashboardSnapshot> {
    const response = await this.http.post<
      ApiResponse<PlanningDashboardSnapshot>
    >(`/api/v1/planning/plans/events/${eventId}/revert-changes`, {
      batchId,
    });
    return unwrap(response?.data, "Unable to revert changes.");
  }
}
