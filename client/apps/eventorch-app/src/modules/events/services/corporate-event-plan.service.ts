import { HttpAdapter } from "@/lib/http/http-adapter";
import type { ApiResponse } from "../types/orchestration";
import type {
  AudienceDto,
  BriefResponse,
  ClassificationResponse,
  CorporateEventNormalization,
  CorporateEventPlanResponse,
  DependencyEdgeItem,
  EventBigIdea,
  ExtractionResponse,
  MissingFieldDetectionResult,
  MissingFieldItem,
  ObjectiveDto,
  PlanningIssue,
  PlanningDashboardSnapshot,
  PlanningPlanGeneration,
  ReadinessScoresDef,
  ResolvePlanningIssueResult,
  RiskItem,
  ServiceRequirementStatus,
  ServiceRequirementItem,
  ServiceTiming,
  WorkstreamCatalogResult,
  WorkstreamItem,
} from "../types/corporate-planning";
import type { DependencyType, ServiceStatus } from "../types/orchestration";

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success" && response.data) return response.data;
  throw new Error(response?.message ?? fallback);
};

export class CorporateEventPlanService {
  constructor(private readonly http: HttpAdapter) {}

  async createBrief(payload: {
    readonly rawText: string;
    readonly sourceType?: string;
    readonly eventId?: string;
  }): Promise<BriefResponse> {
    const response = await this.http.post<ApiResponse<BriefResponse>>(
      "/api/v1/planning/briefs",
      payload,
    );
    return unwrap(response?.data, "Unable to create planning brief.");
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

  async runExtraction(briefId: string): Promise<ExtractionResponse> {
    const response = await this.http.post<ApiResponse<ExtractionResponse>>(
      `/api/v1/planning/briefs/${briefId}/extract`,
      {},
    );
    return unwrap(response?.data, "Unable to run extraction.");
  }

  async getExtraction(briefId: string): Promise<ExtractionResponse> {
    const response = await this.http.get<ApiResponse<ExtractionResponse>>(
      `/api/v1/planning/briefs/${briefId}/extraction`,
    );
    return unwrap(response?.data, "Unable to get extraction result.");
  }

  async classifyBrief(briefId: string): Promise<ClassificationResponse> {
    const response = await this.http.post<ApiResponse<ClassificationResponse>>(
      `/api/v1/planning/briefs/${briefId}/classify`,
      {},
    );
    return unwrap(response?.data, "Unable to classify brief.");
  }

  async normalizeBrief(briefId: string): Promise<CorporateEventNormalization> {
    const response = await this.http.post<
      ApiResponse<CorporateEventNormalization>
    >(`/api/v1/planning/briefs/${briefId}/normalize`, {});
    return unwrap(response?.data, "Unable to normalize brief.");
  }

  async getNormalization(
    briefId: string,
  ): Promise<CorporateEventNormalization> {
    const response = await this.http.get<
      ApiResponse<CorporateEventNormalization>
    >(`/api/v1/planning/briefs/${briefId}/normalization`);
    return unwrap(response?.data, "Unable to get normalization.");
  }

  async getMissingFieldsByBrief(briefId: string): Promise<MissingFieldItem[]> {
    const response = await this.http.get<ApiResponse<MissingFieldItem[]>>(
      `/api/v1/planning/briefs/${briefId}/missing-fields`,
    );
    return unwrap(response?.data, "Unable to get missing fields.");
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

  async getGeneratedPlan(planId: string): Promise<PlanningPlanGeneration> {
    const response = await this.http.get<ApiResponse<PlanningPlanGeneration>>(
      `/api/v1/planning/plans/${planId}/generated`,
    );
    return unwrap(response?.data, "Unable to get generated plan.");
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

  async detectMissingFields(
    planId: string,
  ): Promise<MissingFieldDetectionResult> {
    const response = await this.http.get<
      ApiResponse<MissingFieldDetectionResult>
    >(`/api/v1/planning/plans/${planId}/missing-fields`);
    return unwrap(response?.data, "Unable to detect missing fields.");
  }

  async getReadiness(planId: string): Promise<ReadinessScoresDef> {
    const response = await this.http.get<ApiResponse<ReadinessScoresDef>>(
      `/api/v1/planning/plans/${planId}/readiness`,
    );
    return unwrap(response?.data, "Unable to get readiness scores.");
  }

  async updateField(
    planId: string,
    fieldPath: string,
    resolvedValue: string,
  ): Promise<void> {
    await this.http.patch<ApiResponse<null>>(
      `/api/v1/planning/plans/${planId}/fields`,
      { fieldPath, resolvedValue },
    );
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

  async getPlanningIssues(
    eventId: string,
  ): Promise<readonly PlanningIssue[]> {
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

  async changePlanningServiceStatus(input: {
    readonly eventId: string;
    readonly serviceId: string;
    readonly data: { readonly status: ServiceStatus };
  }): Promise<ServiceRequirementItem> {
    return this.updateServiceRequirement(input.serviceId, {
      status: toServiceRequirementStatus(input.data.status),
    });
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

  async regenerateBigIdeaSection(planId: string, sectionKey: string): Promise<EventBigIdea> {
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

  async exportBigIdea(planId: string, format: 'pdf' | 'docx'): Promise<Blob> {
    return this.http.getBlob(
      `/api/v1/planning/plans/${planId}/big-idea/export`,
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
    const response = await this.http.get<ApiResponse<ObjectiveDto[]>>(`/api/v1/planning/plans/${planId}/objectives`);
    return unwrap(response?.data, "Unable to load objectives.");
  }

  async saveObjectives(planId: string, objectives: ObjectiveDto[]): Promise<ObjectiveDto[]> {
    const response = await this.http.put<ApiResponse<ObjectiveDto[]>>(`/api/v1/planning/plans/${planId}/objectives`, objectives);
    return unwrap(response?.data, "Unable to save objectives.");
  }

  async getAudience(planId: string): Promise<AudienceDto> {
    const response = await this.http.get<ApiResponse<AudienceDto>>(`/api/v1/planning/plans/${planId}/audience`);
    return unwrap(response?.data, "Unable to load audience profile.");
  }

  async updateAudience(planId: string, dto: AudienceDto): Promise<AudienceDto> {
    const response = await this.http.patch<ApiResponse<AudienceDto>>(`/api/v1/planning/plans/${planId}/audience`, dto);
    return unwrap(response?.data, "Unable to save audience profile.");
  }
}

function toServiceRequirementStatus(
  status: ServiceStatus,
): ServiceRequirementStatus {
  switch (status) {
    case "CONFIRMED":
      return "VALIDATED";
    case "IN_PROGRESS":
    case "COMPLETED":
      return "READY_FOR_COORDINATION";
    case "BLOCKED":
      return "NEEDS_REVIEW";
    case "ASSIGNED":
    case "NOT_ASSIGNED":
    default:
      return "REQUIRED";
  }
}
