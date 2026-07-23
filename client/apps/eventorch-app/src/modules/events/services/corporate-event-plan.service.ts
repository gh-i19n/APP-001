import { HttpAdapter } from "@/lib/http/http-adapter";
import type { ApiResponse } from "../types/orchestration";
import type {
  AudienceDto,
  BriefUnderstanding,
  BriefIngestionResponse,
  CorporateEventNormalization,
  CorporateEventPlanResponse,
  CoordinationProposalStatusResponse,
  CreateWorkstreamResponsibilityInput,
  CreateWorkstreamInput,
  ConvertOpenItemToConstraintInput,
  ConvertOpenItemToRiskInput,
  ConvertOpenItemToServiceInput,
  DependencyEdgeItem,
  EventBigIdea,
  ObjectiveDto,
  ObjectivesDraftDto,
  OpenItemServiceConversionResult,
  PlanImpactPreviewResponse,
  PlanningIssue,
  PlanningIssueEscalationStatus,
  PlanningDashboardSnapshot,
  PlanningPlanGeneration,
  ResolvePlanningIssueResult,
  RiskItem,
  ServiceRequirementItem,
  ServiceTiming,
  WorkstreamCatalogResult,
  WorkstreamCatalogListResult,
  WorkstreamItem,
  DeliverableItem,
  TaskItem,
  UpdateWorkstreamResponsibilityInput,
  BriefDocumentVersion,
  FieldProvenance,
} from "../types/corporate-planning";
import type { DependencyType } from "../types/orchestration";

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success" && response.data) return response.data;
  throw new Error(response?.message ?? fallback);
};

export class CorporateEventPlanService {
  constructor(private readonly http: HttpAdapter) {}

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

  async submitBrief(
    eventId: string,
    rawText: string,
    source: "PASTED" | "UPLOADED" = "PASTED",
    file?: File,
  ): Promise<BriefIngestionResponse> {
    const form = new FormData();
    form.append("rawText", rawText);
    form.append("source", source);
    if (file) form.append("file", file);
    const response = await this.http.post<ApiResponse<BriefIngestionResponse>>(
      `/api/v1/events/${eventId}/briefs`,
      form,
    );
    return unwrap(response?.data, "Unable to submit brief.");
  }

  async extractBriefFile(file: File): Promise<{
    readonly filename: string;
    readonly extension: string;
    readonly text: string;
  }> {
    const form = new FormData();
    form.append("file", file);
    const response = await this.http.post<
      ApiResponse<{
        readonly filename: string;
        readonly extension: string;
        readonly text: string;
      }>
    >("/api/v1/planning/briefs/extract-file", form);
    return unwrap(response?.data, "Unable to extract file contents.");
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
    return unwrap(response?.data, "Unable to load Coordination proposal status.");
  }

  async proposeCoordinationPlan(planId: string): Promise<PlanningPlanGeneration> {
    const response = await this.http.post<ApiResponse<PlanningPlanGeneration>>(
      `/api/v1/planning/plans/${planId}/coordination/proposal`,
      {},
    );
    return unwrap(response?.data, "Unable to generate Coordination proposal.");
  }

  async commitCoordinationPlan(planId: string): Promise<PlanningPlanGeneration> {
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
  ): Promise<{ batchId: string; sentCount: number }> {
    const response = await this.http.post<
      ApiResponse<{ batchId: string; sentCount: number }>
    >(`/api/v1/planning/plans/${planId}/understanding/review-link`, {
      clientEmails,
    });
    return unwrap(
      response?.data,
      "Unable to send the brief understanding for review.",
    );
  }

  async patchUobSection(
    planId: string,
    sectionKey: string,
    fields: Record<string, unknown>,
  ): Promise<BriefUnderstanding | null> {
    const response = await this.http.patch<ApiResponse<BriefUnderstanding>>(
      `/api/v1/planning/plans/${planId}/understanding/draft`,
      { sectionKey, fields },
    );
    if (response?.data?.status === "success") {
      return response.data.data ?? null;
    }
    throw new Error(
      response?.data?.message ?? "Unable to update the Brief Understanding.",
    );
  }

  /**
   * Dismisses an intra-document contradiction (the AI's own draft
   * disagreeing with itself). Brief-drift contradictions — field2 starting
   * with "brief." — are rejected by the backend; those resolve through Open
   * Questions instead.
   */
  async dismissContradiction(
    planId: string,
    contradiction: {
      readonly field1?: string;
      readonly value1?: unknown;
      readonly field2?: string;
      readonly value2?: unknown;
      readonly resolution?: string;
    },
  ): Promise<BriefUnderstanding | null> {
    const response = await this.http.post<ApiResponse<BriefUnderstanding>>(
      `/api/v1/planning/plans/${planId}/understanding/draft/contradictions/dismiss`,
      contradiction,
    );
    if (response?.data?.status === "success") {
      return response.data.data ?? null;
    }
    throw new Error(
      response?.data?.message ?? "Unable to dismiss the contradiction.",
    );
  }

  /** Marks an assumption reviewed — clears needsReview, keeps the assumption. */
  async acknowledgeAssumption(
    planId: string,
    assumption: { readonly assumption: string; readonly basis: string | null },
  ): Promise<BriefUnderstanding | null> {
    const response = await this.http.post<ApiResponse<BriefUnderstanding>>(
      `/api/v1/planning/plans/${planId}/understanding/draft/assumptions/acknowledge`,
      assumption,
    );
    if (response?.data?.status === "success") {
      return response.data.data ?? null;
    }
    throw new Error(
      response?.data?.message ?? "Unable to acknowledge the assumption.",
    );
  }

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

  async getWorkstreams(planId: string): Promise<WorkstreamItem[]> {
    const response = await this.http.get<ApiResponse<WorkstreamItem[]>>(
      `/api/v1/planning/plans/${planId}/workstreams`,
    );
    return unwrap(response?.data, "Unable to get workstreams.");
  }

  async createWorkstream(
    planId: string,
    input: CreateWorkstreamInput,
  ): Promise<WorkstreamItem> {
    const response = await this.http.post<ApiResponse<WorkstreamItem>>(
      `/api/v1/planning/plans/${planId}/workstreams`,
      input,
    );
    return unwrap(response?.data, "Unable to create workstream.");
  }

  /** Adds internal accountability beneath an existing shared workstream. */
  async createWorkstreamResponsibility(
    planId: string,
    workstreamId: string,
    input: CreateWorkstreamResponsibilityInput,
  ): Promise<void> {
    await this.http.post(
      `/api/v1/planning/plans/${planId}/workstreams/${workstreamId}/responsibilities`,
      input,
    );
  }

  /** Edits or assigns an internal workstream responsibility. */
  async updateWorkstreamResponsibility(
    planId: string,
    workstreamId: string,
    responsibilityId: string,
    input: UpdateWorkstreamResponsibilityInput,
  ): Promise<void> {
    await this.http.patch(
      `/api/v1/planning/plans/${planId}/workstreams/${workstreamId}/responsibilities/${responsibilityId}`,
      input,
    );
  }

  /** Removes responsibility scope without removing its workstream. */
  async removeWorkstreamResponsibility(
    planId: string,
    workstreamId: string,
    responsibilityId: string,
  ): Promise<void> {
    await this.http.delete(
      `/api/v1/planning/plans/${planId}/workstreams/${workstreamId}/responsibilities/${responsibilityId}`,
    );
  }

  async updateWorkstream(
    planId: string,
    workstreamId: string,
    fields: {
      name?: string;
      description?: string | null;
      ownerRole?: string | null;
      leadTeamMemberId?: string | null;
    },
  ): Promise<WorkstreamItem> {
    const response = await this.http.patch<ApiResponse<WorkstreamItem>>(
      `/api/v1/planning/plans/${planId}/workstreams/${workstreamId}`,
      fields,
    );
    return unwrap(response?.data, "Unable to update workstream.");
  }

  async removeWorkstream(
    planId: string,
    workstreamId: string,
    moveToWorkstreamId?: string | null,
  ): Promise<void> {
    const url = moveToWorkstreamId
      ? `/api/v1/planning/plans/${planId}/workstreams/${workstreamId}?moveToWorkstreamId=${moveToWorkstreamId}`
      : `/api/v1/planning/plans/${planId}/workstreams/${workstreamId}`;
    await this.http.delete(url);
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
      readonly workstreamId: string | null;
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

  async convertOpenItemToService(
    planId: string,
    input: ConvertOpenItemToServiceInput,
  ): Promise<OpenItemServiceConversionResult> {
    const response = await this.http.post<
      ApiResponse<OpenItemServiceConversionResult>
    >(
      `/api/v1/planning/plans/${planId}/open-items/${input.sourceType}/${input.sourceId}/convert-to-service`,
      {
        mode: input.mode,
        targetServiceId: input.targetServiceId,
        serviceName: input.serviceName,
        workstreamId: input.workstreamId,
        priority: input.priority,
        category: input.category,
        timing: input.timing,
        description: input.description,
        ownerRole: input.ownerRole,
        requirementText: input.requirementText,
      },
    );
    return unwrap(response?.data, "Unable to convert open item.");
  }

  async convertOpenItemToConstraint(
    planId: string,
    input: ConvertOpenItemToConstraintInput,
  ): Promise<OpenItemServiceConversionResult> {
    const response = await this.http.post<
      ApiResponse<OpenItemServiceConversionResult>
    >(
      `/api/v1/planning/plans/${planId}/open-items/${input.sourceType}/${input.sourceId}/convert-to-constraint`,
      {
        targetServiceId: input.targetServiceId,
        constraintDescription: input.constraintDescription,
        constraintType: input.constraintType,
        constraintSeverity: input.constraintSeverity,
      },
    );
    return unwrap(response?.data, "Unable to convert open item to constraint.");
  }

  async convertOpenItemToRisk(
    planId: string,
    input: ConvertOpenItemToRiskInput,
  ): Promise<OpenItemServiceConversionResult> {
    const response = await this.http.post<
      ApiResponse<OpenItemServiceConversionResult>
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

  async getOpenItemServiceConversions(
    planId: string,
  ): Promise<OpenItemServiceConversionResult[]> {
    const response = await this.http.get<
      ApiResponse<OpenItemServiceConversionResult[]>
    >(`/api/v1/planning/plans/${planId}/open-items/service-conversions`);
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
  }): Promise<ResolvePlanningIssueResult> {
    const response = await this.http.post<
      ApiResponse<ResolvePlanningIssueResult>
    >(
      `/api/v1/events/${input.eventId}/planning-issues/${input.issueId}/resolve`,
      { answer: input.answer },
    );
    return unwrap(response?.data, "Unable to resolve planning issue.");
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
    if (response?.data?.status === "success" && response.data.data) {
      return response.data.data;
    }
    return null;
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
  ): Promise<{ batchId: string; sentCount: number }> {
    const response = await this.http.post<
      ApiResponse<{ batchId: string; sentCount: number }>
    >(`/api/v1/planning/plans/${planId}/big-idea/review-link`, {
      clientEmails,
    });
    return unwrap(response?.data, "Unable to send Big Idea for review.");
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

  async getWorkstreamCatalog(
    planId: string,
    workstreamSlug: string,
  ): Promise<WorkstreamCatalogResult> {
    const response = await this.http.get<ApiResponse<WorkstreamCatalogResult>>(
      `/api/v1/planning/plans/${planId}/catalog/workstream/${workstreamSlug}`,
    );
    return unwrap(response?.data, "Unable to load workstream catalog.");
  }

  async getWorkstreamCatalogList(
    planId: string,
  ): Promise<WorkstreamCatalogListResult> {
    const response = await this.http.get<
      ApiResponse<WorkstreamCatalogListResult>
    >(`/api/v1/planning/plans/${planId}/catalog/workstreams`);
    return unwrap(response?.data, "Unable to load catalog workstreams.");
  }

  async addCatalogWorkstream(
    planId: string,
    workstreamSlug: string,
  ): Promise<WorkstreamItem> {
    const response = await this.http.post<ApiResponse<WorkstreamItem>>(
      `/api/v1/planning/plans/${planId}/catalog/workstreams/${workstreamSlug}/add`,
      {},
    );
    return unwrap(response?.data, "Unable to add catalog workstream.");
  }

  async addCatalogService(
    planId: string,
    workstreamSlug: string,
    serviceSlug: string,
  ): Promise<void> {
    await this.http.post(
      `/api/v1/planning/plans/${planId}/catalog/workstream/${workstreamSlug}/add/${serviceSlug}`,
      {},
    );
  }

  async removeCatalogService(
    planId: string,
    workstreamSlug: string,
    serviceSlug: string,
  ): Promise<void> {
    await this.http.delete(
      `/api/v1/planning/plans/${planId}/catalog/workstream/${workstreamSlug}/remove/${serviceSlug}`,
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

  // ---- Deliverables ----

  async listDeliverables(
    planId: string,
    serviceId: string,
  ): Promise<DeliverableItem[]> {
    const response = await this.http.get<ApiResponse<DeliverableItem[]>>(
      `/api/v1/planning/services/${serviceId}/deliverables`,
    );
    return unwrap(response?.data, "Unable to load deliverables.");
  }

  async createDeliverable(
    planId: string,
    serviceId: string,
    payload: {
      description: string;
      dueDate?: string | null;
      assignedTo?: string | null;
      acceptanceCriteria?: string | null;
    },
  ): Promise<DeliverableItem> {
    const response = await this.http.post<ApiResponse<DeliverableItem>>(
      `/api/v1/planning/services/${serviceId}/deliverables`,
      payload,
    );
    return unwrap(response?.data, "Unable to create deliverable.");
  }

  async updateDeliverable(
    planId: string,
    serviceId: string,
    deliverableId: string,
    payload: {
      description: string;
      dueDate?: string | null;
      assignedTo?: string | null;
      acceptanceCriteria?: string | null;
    },
  ): Promise<DeliverableItem> {
    const response = await this.http.patch<ApiResponse<DeliverableItem>>(
      `/api/v1/planning/services/${serviceId}/deliverables/${deliverableId}`,
      payload,
    );
    return unwrap(response?.data, "Unable to update deliverable.");
  }

  async deleteDeliverable(
    planId: string,
    serviceId: string,
    deliverableId: string,
  ): Promise<void> {
    await this.http.delete<void>(
      `/api/v1/planning/services/${serviceId}/deliverables/${deliverableId}`,
    );
  }

  // ---- Tasks ----

  async listTasks(planId: string, serviceId: string): Promise<TaskItem[]> {
    const response = await this.http.get<ApiResponse<TaskItem[]>>(
      `/api/v1/planning/services/${serviceId}/tasks`,
    );
    return unwrap(response?.data, "Unable to load tasks.");
  }

  async createTask(
    planId: string,
    serviceId: string,
    payload: {
      title: string;
      description?: string | null;
      priority?: string | null;
      assignedTo?: string | null;
      dueDate?: string | null;
    },
  ): Promise<TaskItem> {
    const response = await this.http.post<ApiResponse<TaskItem>>(
      `/api/v1/planning/services/${serviceId}/tasks`,
      payload,
    );
    return unwrap(response?.data, "Unable to create task.");
  }

  async updateTask(
    planId: string,
    serviceId: string,
    taskId: string,
    payload: {
      title?: string | null;
      description?: string | null;
      priority?: string | null;
      assignedTo?: string | null;
      dueDate?: string | null;
    },
  ): Promise<TaskItem> {
    const response = await this.http.patch<ApiResponse<TaskItem>>(
      `/api/v1/planning/services/${serviceId}/tasks/${taskId}`,
      payload,
    );
    return unwrap(response?.data, "Unable to update task.");
  }

  async deleteTask(
    planId: string,
    serviceId: string,
    taskId: string,
  ): Promise<void> {
    await this.http.delete<void>(
      `/api/v1/planning/services/${serviceId}/tasks/${taskId}`,
    );
  }

  // ---- Lifecycle Transition ----

  async transitionLifecycle(
    planId: string,
    serviceId: string,
    lifecycleStatus: string,
  ): Promise<PlanningDashboardSnapshot["serviceGraph"]["nodes"][number]> {
    const response = await this.http.patch<
      ApiResponse<PlanningDashboardSnapshot["serviceGraph"]["nodes"][number]>
    >(`/api/v1/planning/services/${serviceId}/lifecycle`, {
      lifecycleStatus,
    });
    return unwrap(response?.data, "Unable to transition lifecycle.");
  }
}
