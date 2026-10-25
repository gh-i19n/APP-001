import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import { loadEventSnapshot } from "@/shared/event-context/load-event-snapshot";
import type {
  AudienceDto,
  BriefDocumentVersion,
  BriefIdentityChoice,
  BriefIngestionResponse,
  BriefUnderstanding,
  CorporateEventNormalization,
  CorporateEventPlanResponse,
  EventBigIdea,
  FieldProvenance,
  ObjectiveDto,
  ObjectivesDraftDto,
  PlanImpactPreviewResponse,
  PlanningIssue,
  PlanningIssueEscalationStatus,
  PlanningPlanGeneration,
  ResolvePlanningIssueResult,
} from "@eventorch/api/contracts/corporate-planning";
import type { ApiResponse } from "@eventorch/api/contracts/orchestration";
import { unwrapApiData as unwrap } from "@eventorch/api/responses";

export class ConceptPlanningService {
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
    key: string,
    file?: File,
  ): Promise<BriefIngestionResponse> {
    const form = new FormData();
    form.append("rawText", rawText);
    if (file) form.append("file", file);
    const response = await this.http.post<ApiResponse<BriefIngestionResponse>>(
      `/api/v1/events/${eventId}/briefs`,
      form,
      { "Idempotency-Key": key },
    );
    return unwrap(response?.data, "Unable to save brief.");
  }

  async latestBriefAttempt(
    eventId: string,
  ): Promise<BriefIngestionResponse | null> {
    const response = await this.http.get<
      ApiResponse<BriefIngestionResponse | null>
    >(`/api/v1/events/${eventId}/brief-attempts/latest`);
    if (response?.data?.status === "success" && response.data.data == null)
      return null;
    return unwrap(response?.data, "Unable to check brief progress.");
  }

  async retryBrief(
    eventId: string,
    documentId: string,
    key: string,
    identityChoice?: BriefIdentityChoice,
  ): Promise<BriefIngestionResponse> {
    const response = await this.http.post<ApiResponse<BriefIngestionResponse>>(
      `/api/v1/events/${eventId}/briefs/${documentId}/retry`,
      identityChoice ? { choice: identityChoice } : {},
      { "Idempotency-Key": key },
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
    batchId: string;
    sentCount: number;
    failedRecipients: string[];
  }> {
    const response = await this.http.post<
      ApiResponse<{
        batchId: string;
        sentCount: number;
        failedRecipients: string[];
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
    | import("@eventorch/api/contracts/corporate-planning").BriefUnderstandingReviewStatus
    | null
  > {
    const response = await this.http.get<
      ApiResponse<
        | import("@eventorch/api/contracts/corporate-planning").BriefUnderstandingReviewStatus
        | null
      >
    >(`/api/v1/planning/plans/${planId}/understanding/review-status`);
    if (response?.data?.status !== "success") {
      throw new Error("Unable to load the brief understanding review status.");
    }
    return response.data.data ?? null;
  }

  async approvePlan(planId: string): Promise<CorporateEventPlanResponse> {
    const response = await this.http.post<
      ApiResponse<CorporateEventPlanResponse>
    >(`/api/v1/planning/plans/${planId}/approve`, {});
    return unwrap(response?.data, "Unable to approve plan.");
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

  async lockPlanningSnapshot(input: {
    readonly eventId: string;
    readonly approval: boolean;
    readonly acknowledgeBudgetOverride: boolean;
  }): Promise<CorporateEventPlanResponse> {
    if (!input.approval) {
      throw new Error("Planner approval is required to lock the plan.");
    }
    const snapshot = await loadEventSnapshot(this.http, input.eventId);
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
  ): Promise<{
    batchId: string;
    sentCount: number;
    failedRecipients: string[];
  }> {
    const response = await this.http.post<
      ApiResponse<{
        batchId: string;
        sentCount: number;
        failedRecipients: string[];
      }>
    >(`/api/v1/planning/plans/${planId}/big-idea/review-link`, {
      clientEmails,
    });
    return unwrap(response?.data, "Unable to send Big Idea for review.");
  }

  async retryBigIdeaReviewDelivery(
    planId: string,
    batchId: string,
    clientEmails: readonly string[],
  ): Promise<{
    batchId: string;
    sentCount: number;
    failedRecipients: string[];
  }> {
    const response = await this.http.post<
      ApiResponse<{
        batchId: string;
        sentCount: number;
        failedRecipients: string[];
      }>
    >(
      `/api/v1/planning/plans/${planId}/big-idea/review-link/${batchId}/retry`,
      {
        clientEmails,
      },
    );
    return unwrap(response?.data, "Unable to retry Big Idea delivery.");
  }

  async getBigIdeaReviewStatus(
    planId: string,
  ): Promise<
    | import("@eventorch/api/contracts/corporate-planning").BigIdeaReviewStatus
    | null
  > {
    const response = await this.http.get<
      ApiResponse<
        | import("@eventorch/api/contracts/corporate-planning").BigIdeaReviewStatus
        | null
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
}
