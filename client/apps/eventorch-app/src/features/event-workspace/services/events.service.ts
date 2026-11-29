import {
  buildPlannerBlueprint,
  PlannerEventSource,
} from "@/features/event-workspace/utilities/setup/mapper";
import { unwrapRiskDecisionResponse } from "@/features/risk-management/services/event-risk-api-response";
import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import type { ConceptReopenImpact } from "@eventorch/api/contracts/approval";
import type { CloseoutChecklistDto } from "@eventorch/api/contracts/closeout";
import type { ControlCentreDto } from "@eventorch/api/contracts/control";
import type {
  AddTeamMemberPayload,
  EventTeamMemberResponse,
  UpdateTeamMemberPayload,
} from "@eventorch/api/contracts/corporate-planning";
import type {
  EventRisk,
  EventRiskDraft,
  EventRiskStatus,
} from "@eventorch/api/contracts/event-risk";
import type {
  EventCustomRole,
  EventRoleAssignment,
  EventRoleCatalogue,
  EventRoleDraft,
} from "@eventorch/api/contracts/event-roles";
import type {
  ActivatePhasePayload,
  ApiResponse,
  AuthorizationAuditDto,
  ChangeEventStatusPayload,
  CreateEventPayload,
  EventApiDetail,
  EventApiListItem,
  EventBlueprint,
  EventPortfolioSnapshot,
  EventStage,
  EventStatus,
  OrganizationMember,
  PaginatedResponse,
  StageReadiness,
  StageTransitionPayload,
  UpdateEventPayload,
} from "@eventorch/api/contracts/orchestration";

export interface EventListParameters {
  readonly page?: number;
  readonly size?: number;
  readonly sort?: string;
  readonly status?: EventStatus;
  /** Filters by the first 5C stage that is not COMPLETE. */
  readonly currentStage?: EventStage;
  readonly search?: string;
}

const unwrapApiResponse = <TData>(
  response: ApiResponse<TData> | undefined,
  fallbackMessage: string,
): TData => {
  if (response?.status === "success" && response.data) {
    return response.data;
  }

  throw new Error(response?.message ?? fallbackMessage);
};

const toQueryParameters = (
  parameters: EventListParameters,
): Record<string, string | number | boolean> => {
  const query: Record<string, string | number | boolean> = {};

  if (parameters.page !== undefined) query.page = parameters.page;
  if (parameters.size !== undefined) query.size = parameters.size;
  if (parameters.sort !== undefined) query.sort = parameters.sort;
  if (parameters.status !== undefined) query.status = parameters.status;
  if (parameters.currentStage !== undefined)
    query.currentStage = parameters.currentStage;
  if (parameters.search !== undefined) query.search = parameters.search;

  return query;
};

export class EventsService {
  constructor(private readonly http: HttpAdapter) {}

  async listEventRisks(eventId: string): Promise<EventRisk[]> {
    const response = await this.http.get<ApiResponse<EventRisk[]>>(
      `/api/v1/events/${eventId}/risks`,
    );
    return unwrapApiResponse(response?.data, "Unable to load event risks.");
  }

  async analyzeEventRisks(eventId: string): Promise<EventRisk[]> {
    const response = await this.http.post<ApiResponse<EventRisk[]>>(
      `/api/v1/events/${eventId}/risks/analyze`,
      {},
    );
    return unwrapApiResponse(response?.data, "Unable to analyze event risks.");
  }

  async suggestEventRisks(eventId: string): Promise<EventRisk[]> {
    const response = await this.http.post<ApiResponse<EventRisk[]>>(
      `/api/v1/events/${eventId}/risks/analyze-ai`,
      {},
    );
    return unwrapApiResponse(
      response?.data,
      "AI risk suggestions are unavailable.",
    );
  }

  async refreshEventRiskHeadlines(eventId: string): Promise<EventRisk[]> {
    const response = await this.http.post<ApiResponse<EventRisk[]>>(
      `/api/v1/events/${eventId}/risks/headlines`,
      {},
    );
    return unwrapApiResponse(
      response?.data,
      "Unable to prepare risk headlines.",
    );
  }

  async createEventRisk(
    eventId: string,
    draft: EventRiskDraft,
  ): Promise<EventRisk> {
    const response = await this.http.post<ApiResponse<EventRisk>>(
      `/api/v1/events/${eventId}/risks`,
      draft,
    );
    return unwrapApiResponse(response?.data, "Unable to create the risk.");
  }

  async updateEventRisk(
    eventId: string,
    risk: EventRisk,
    draft: EventRiskDraft,
  ): Promise<EventRisk> {
    const response = await this.http.patch<ApiResponse<EventRisk>>(
      `/api/v1/events/${eventId}/risks/${risk.id}`,
      {
        ...draft,
        version: risk.version,
      },
    );
    return unwrapApiResponse(response?.data, "Unable to update the risk.");
  }

  async decideEventRisk(
    eventId: string,
    risk: EventRisk,
    status: EventRiskStatus,
    reason: string,
  ): Promise<EventRisk> {
    const response = await this.http.post<ApiResponse<EventRisk>>(
      `/api/v1/events/${eventId}/risks/${risk.id}/decisions`,
      {
        version: risk.version,
        status,
        reason,
      },
    );
    return unwrapRiskDecisionResponse(response?.data);
  }

  async getEventRoles(eventId: string): Promise<EventRoleCatalogue> {
    const response = await this.http.get<ApiResponse<EventRoleCatalogue>>(
      `/api/v1/events/${eventId}/roles`,
    );
    return unwrapApiResponse(response?.data, "Unable to load event roles.");
  }

  async createEventRole(
    eventId: string,
    draft: EventRoleDraft,
  ): Promise<EventCustomRole> {
    const response = await this.http.post<ApiResponse<EventCustomRole>>(
      `/api/v1/events/${eventId}/roles`,
      draft,
    );
    return unwrapApiResponse(response?.data, "Unable to create the role.");
  }

  async updateEventRole(
    eventId: string,
    role: EventCustomRole,
    draft: EventRoleDraft,
  ): Promise<EventCustomRole> {
    const response = await this.http.put<ApiResponse<EventCustomRole>>(
      `/api/v1/events/${eventId}/roles/${role.id}`,
      {
        name: draft.name,
        description: draft.description,
        permissions: draft.permissions,
        version: role.version,
      },
    );
    return unwrapApiResponse(response?.data, "Unable to update the role.");
  }

  async archiveEventRole(eventId: string, roleId: string): Promise<void> {
    const response = await this.http.delete(
      `/api/v1/events/${eventId}/roles/${roleId}`,
    );
    if (response?.status !== 204)
      throw new Error(
        "Unable to archive the role. Remove its assignments first.",
      );
  }

  async assignEventRole(
    eventId: string,
    roleId: string,
    teamMemberId: string,
    resourceId: string | null,
  ): Promise<EventRoleAssignment> {
    const response = await this.http.post<ApiResponse<EventRoleAssignment>>(
      `/api/v1/events/${eventId}/roles/assignments`,
      {
        roleId,
        teamMemberId,
        resourceId,
      },
    );
    return unwrapApiResponse(response?.data, "Unable to assign the role.");
  }

  async removeEventRoleAssignment(
    eventId: string,
    assignmentId: string,
  ): Promise<void> {
    const response = await this.http.delete(
      `/api/v1/events/${eventId}/roles/assignments/${assignmentId}`,
    );
    if (response?.status !== 204)
      throw new Error("Unable to remove the role assignment.");
  }

  async listEvents(
    parameters: EventListParameters = {},
  ): Promise<PaginatedResponse<EventApiListItem>> {
    const response = await this.http.get<
      ApiResponse<PaginatedResponse<EventApiListItem>>
    >("/api/v1/events", toQueryParameters(parameters));

    return unwrapApiResponse(response?.data, "Unable to load events.");
  }

  async getPortfolioSnapshot(asOf: string): Promise<EventPortfolioSnapshot> {
    const response = await this.http.get<ApiResponse<EventPortfolioSnapshot>>(
      "/api/v1/events/portfolio-snapshot",
      { asOf },
    );
    return unwrapApiResponse(
      response?.data,
      "Unable to load the event snapshot.",
    );
  }

  async getEvent(eventId: string): Promise<EventApiDetail> {
    const response = await this.http.get<ApiResponse<EventApiDetail>>(
      `/api/v1/events/${eventId}`,
    );

    return unwrapApiResponse(
      response?.data,
      "Unable to load the selected event.",
    );
  }

  /** Loads persisted authorization decisions for event governance users. */
  async getAuthorizationAudit(
    eventId: string,
  ): Promise<AuthorizationAuditDto[]> {
    const response = await this.http.get<ApiResponse<AuthorizationAuditDto[]>>(
      `/api/v1/events/${eventId}/authorization-audit`,
    );
    return unwrapApiResponse(
      response?.data,
      "Unable to load authorization audit.",
    );
  }

  async createEvent(payload: CreateEventPayload): Promise<EventApiDetail> {
    const response = await this.http.post<ApiResponse<EventApiDetail>>(
      "/api/v1/events",
      payload,
    );

    return unwrapApiResponse(response?.data, "Unable to create event.");
  }

  async updateEvent({
    event,
    eventId,
  }: UpdateEventPayload): Promise<EventApiDetail> {
    const response = await this.http.put<ApiResponse<EventApiDetail>>(
      `/api/v1/events/${eventId}`,
      event,
    );

    return unwrapApiResponse(response?.data, "Unable to update event.");
  }

  async deleteEvent(eventId: string): Promise<void> {
    await this.http.delete<void>(`/api/v1/events/${eventId}`);
  }

  async getOrganizationMembers(): Promise<OrganizationMember[]> {
    // Backend returns memberships as { userId, orgRole, ... }; map to the
    // frontend's stable { id, role } shape so consumers stay unchanged.
    const response = await this.http.get<
      ApiResponse<
        {
          userId: string;
          firstName: string;
          lastName: string;
          email: string;
          orgRole: string;
          membershipStatus?: "ACTIVE" | "SUSPENDED";
        }[]
      >
    >("/api/v1/organization/members");
    const members = unwrapApiResponse(
      response?.data,
      "Unable to load organization members.",
    );
    return members.map((m) => ({
      id: m.userId,
      firstName: m.firstName,
      lastName: m.lastName,
      email: m.email,
      role: m.orgRole,
      membershipStatus: m.membershipStatus,
    }));
  }

  async addOrganizationMember(payload: {
    email: string;
    role: string;
  }): Promise<OrganizationMember> {
    const response = await this.http.post<ApiResponse<OrganizationMember>>(
      "/api/v1/organization/members",
      payload,
    );
    return unwrapApiResponse(
      response?.data,
      "Unable to add organization member.",
    );
  }

  async updateOrganizationMember(
    memberId: string,
    role: string,
  ): Promise<OrganizationMember> {
    const response = await this.http.patch<ApiResponse<OrganizationMember>>(
      `/api/v1/organization/members/${memberId}`,
      { role },
    );
    return unwrapApiResponse(response?.data, "Failed to update member.");
  }

  async removeOrganizationMember(memberId: string): Promise<void> {
    await this.http.delete(`/api/v1/organization/members/${memberId}`);
  }

  async changeEventStatus({
    eventId,
    newStatus,
    reason,
  }: ChangeEventStatusPayload): Promise<EventApiDetail> {
    const response = await this.http.patch<ApiResponse<EventApiDetail>>(
      `/api/v1/events/${eventId}/status`,
      { newStatus, reason },
    );

    return unwrapApiResponse(response?.data, "Unable to change event status.");
  }

  async activatePhase({
    eventId,
    phase,
  }: ActivatePhasePayload): Promise<EventApiDetail> {
    const response = await this.http.patch<ApiResponse<EventApiDetail>>(
      `/api/v1/events/${eventId}/phases/${phase}/activate`,
      {},
    );
    return unwrapApiResponse(response?.data, "Unable to activate phase.");
  }

  async completePhase({
    eventId,
    phase,
  }: ActivatePhasePayload): Promise<EventApiDetail> {
    const response = await this.http.patch<ApiResponse<EventApiDetail>>(
      `/api/v1/events/${eventId}/phases/${phase}/complete`,
      {},
    );
    return unwrapApiResponse(response?.data, "Unable to complete phase.");
  }

  async startStage({
    eventId,
    stage,
  }: StageTransitionPayload): Promise<EventApiDetail> {
    const response = await this.http.patch<ApiResponse<EventApiDetail>>(
      `/api/v1/events/${eventId}/stages/${stage}/start`,
      {},
    );
    return unwrapApiResponse(response?.data, "Unable to start the stage.");
  }

  async markStageReady({
    eventId,
    stage,
  }: StageTransitionPayload): Promise<EventApiDetail> {
    const response = await this.http.patch<ApiResponse<EventApiDetail>>(
      `/api/v1/events/${eventId}/stages/${stage}/ready`,
      {},
    );
    return unwrapApiResponse(
      response?.data,
      "Unable to mark the stage ready for its gate.",
    );
  }

  async completeStage({
    eventId,
    stage,
  }: StageTransitionPayload): Promise<EventApiDetail> {
    const response = await this.http.patch<ApiResponse<EventApiDetail>>(
      `/api/v1/events/${eventId}/stages/${stage}/complete`,
      {},
    );
    return unwrapApiResponse(response?.data, "Unable to complete the stage.");
  }

  async getStageReadiness(
    eventId: string,
    stage: EventStage,
  ): Promise<StageReadiness> {
    const response = await this.http.get<ApiResponse<StageReadiness>>(
      `/api/v1/events/${eventId}/stages/${stage}/readiness`,
    );
    return unwrapApiResponse(response?.data, "Unable to load stage readiness.");
  }

  /**
   * Reopens a client-approved concept for amendment so the team can add a
   * revised source brief. Re-approval is required before Concept completes.
   */
  async reopenConcept(
    eventId: string,
    reason: string,
  ): Promise<EventApiDetail> {
    const response = await this.http.post<ApiResponse<EventApiDetail>>(
      `/api/v1/events/${eventId}/concept/reopen`,
      { reason },
    );
    return unwrapApiResponse(response?.data, "Unable to reopen the concept.");
  }

  async getConceptReopenImpact(eventId: string): Promise<ConceptReopenImpact> {
    const response = await this.http.get<ApiResponse<ConceptReopenImpact>>(
      `/api/v1/events/${eventId}/concept/reopen-impact`,
    );
    return unwrapApiResponse(
      response?.data,
      "Unable to load the reopen impact summary.",
    );
  }

  async getControlCentre(eventId: string): Promise<ControlCentreDto> {
    const response = await this.http.get<ApiResponse<ControlCentreDto>>(
      `/api/v1/events/${eventId}/control/centre`,
    );
    return unwrapApiResponse(
      response?.data,
      "Unable to load the control centre.",
    );
  }

  async getCloseoutChecklist(eventId: string): Promise<CloseoutChecklistDto> {
    const response = await this.http.get<ApiResponse<CloseoutChecklistDto>>(
      `/api/v1/events/${eventId}/closeout/checklist`,
    );
    return unwrapApiResponse(
      response?.data,
      "Unable to load the completion checklist.",
    );
  }

  async listTeamMembers(eventId: string): Promise<EventTeamMemberResponse[]> {
    const response = await this.http.get<
      ApiResponse<EventTeamMemberResponse[]>
    >(`/api/v1/events/${eventId}/team`);
    return unwrapApiResponse(response?.data, "Unable to load team members.");
  }

  async addTeamMember(
    eventId: string,
    payload: AddTeamMemberPayload,
  ): Promise<EventTeamMemberResponse> {
    const response = await this.http.post<ApiResponse<EventTeamMemberResponse>>(
      `/api/v1/events/${eventId}/team`,
      payload,
    );
    return unwrapApiResponse(response?.data, "Unable to add team member.");
  }

  async updateTeamMember(
    eventId: string,
    memberId: string,
    payload: UpdateTeamMemberPayload,
  ): Promise<EventTeamMemberResponse> {
    const response = await this.http.patch<
      ApiResponse<EventTeamMemberResponse>
    >(`/api/v1/events/${eventId}/team/${memberId}`, payload);
    return unwrapApiResponse(response?.data, "Unable to update team member.");
  }

  async removeTeamMember(eventId: string, memberId: string): Promise<void> {
    await this.http.delete<void>(`/api/v1/events/${eventId}/team/${memberId}`);
  }

  async getPlannerBlueprint(eventId?: string): Promise<EventBlueprint> {
    if (eventId) {
      const detail = await this.getEvent(eventId);

      return buildPlannerBlueprint({
        detail,
        listItem: detail,
      });
    }

    const events = await this.listEvents({
      page: 0,
      size: 1,
      sort: "createdAt,desc",
    });
    const selectedEvent = events.content[0];

    if (!selectedEvent) {
      return buildPlannerBlueprint();
    }

    const detail = await this.getEvent(selectedEvent.id);

    const source: PlannerEventSource = {
      detail,
      listItem: selectedEvent,
    };

    return buildPlannerBlueprint(source);
  }
}
