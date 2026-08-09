import { HttpAdapter } from "@/lib/http/http-adapter";
import type { ApiResponse } from "../types/orchestration";
import type {
  ActivityEntryDto,
  CreateWorkItemPayload,
  OrgPlanningIssueDto,
  OrgWorkItemDto,
  UpdateWorkItemPayload,
  UserNotificationDto,
  WorkCommentDto,
  WorkItemDto,
} from "../types/collaboration";

function unwrap<T>(response: ApiResponse<T> | undefined, message: string): T {
  if (response?.status === "success" && response.data != null) {
    return response.data;
  }
  throw new Error(response?.message ?? message);
}

export class CollaborationService {
  constructor(private readonly http: HttpAdapter) {}

  async getMyWork(eventId: string): Promise<readonly WorkItemDto[]> {
    const response = await this.http.get<ApiResponse<readonly WorkItemDto[]>>(
      `/api/v1/events/${eventId}/collaboration/my-work`,
    );
    return unwrap(response?.data, "Unable to load assigned work.");
  }

  /** Org-wide counterpart to getMyWork — every event in the current org, not just one. */
  async getMyWorkAcrossOrg(): Promise<readonly OrgWorkItemDto[]> {
    const response = await this.http.get<
      ApiResponse<readonly OrgWorkItemDto[]>
    >(`/api/v1/organization/collaboration/my-work`);
    return unwrap(response?.data, "Unable to load your open items.");
  }

  /** Clarification/conflict issues assigned to the current user, across every event in the org. */
  async getMyIssuesAcrossOrg(): Promise<readonly OrgPlanningIssueDto[]> {
    const response = await this.http.get<
      ApiResponse<readonly OrgPlanningIssueDto[]>
    >(`/api/v1/organization/collaboration/my-issues`);
    return unwrap(response?.data, "Unable to load your open items.");
  }

  /** Unassigned clarification/conflict issues across the org — event-level blockers nobody's claimed. */
  async getUnassignedIssuesAcrossOrg(): Promise<
    readonly OrgPlanningIssueDto[]
  > {
    const response = await this.http.get<
      ApiResponse<readonly OrgPlanningIssueDto[]>
    >(`/api/v1/organization/collaboration/unassigned-issues`);
    return unwrap(response?.data, "Unable to load items needing attention.");
  }

  async getComments(
    eventId: string,
    contextType: string,
    contextId: string,
  ): Promise<readonly WorkCommentDto[]> {
    const response = await this.http.get<
      ApiResponse<readonly WorkCommentDto[]>
    >(
      `/api/v1/events/${eventId}/collaboration/conversations/${contextType}/${contextId}/comments`,
    );
    return unwrap(response?.data, "Unable to load discussion.");
  }

  async addComment(
    eventId: string,
    contextType: string,
    contextId: string,
    body: string,
  ): Promise<WorkCommentDto> {
    const response = await this.http.post<ApiResponse<WorkCommentDto>>(
      `/api/v1/events/${eventId}/collaboration/conversations/${contextType}/${contextId}/comments`,
      { body },
    );
    return unwrap(response?.data, "Unable to post comment.");
  }

  async getActivity(eventId: string): Promise<readonly ActivityEntryDto[]> {
    const response = await this.http.get<
      ApiResponse<readonly ActivityEntryDto[]>
    >(`/api/v1/events/${eventId}/collaboration/activity`);
    return unwrap(response?.data, "Unable to load event activity.");
  }

  async getNotifications(
    eventId?: string,
  ): Promise<readonly UserNotificationDto[]> {
    const path = eventId
      ? `/api/v1/events/${eventId}/collaboration/notifications`
      : "/api/v1/notifications";
    const response = await this.http.get<
      ApiResponse<readonly UserNotificationDto[]>
    >(path);
    return unwrap(response?.data, "Unable to load notifications.");
  }

  async listWorkItems(eventId: string, stage?: string): Promise<WorkItemDto[]> {
    const suffix = stage ? `?stage=${encodeURIComponent(stage)}` : "";
    const response = await this.http.get<ApiResponse<WorkItemDto[]>>(
      `/api/v1/events/${eventId}/collaboration/work-items${suffix}`,
    );
    return unwrap(response?.data, "Unable to load work items.");
  }

  async markNotificationRead(
    eventId: string | undefined,
    notificationId: string,
  ): Promise<UserNotificationDto> {
    const path = eventId
      ? `/api/v1/events/${eventId}/collaboration/notifications/${notificationId}/read`
      : `/api/v1/notifications/${notificationId}/read`;
    const response = await this.http.patch<ApiResponse<UserNotificationDto>>(
      path,
      {},
    );
    return unwrap(response?.data, "Unable to mark the notification read.");
  }

  async markAllNotificationsRead(eventId?: string): Promise<number> {
    const path = eventId
      ? `/api/v1/events/${eventId}/collaboration/notifications/read-all`
      : "/api/v1/notifications/read-all";
    const response = await this.http.post<ApiResponse<number>>(
      path,
      {},
    );
    return unwrap(response?.data, "Unable to mark notifications read.");
  }

  async createWorkItem(
    eventId: string,
    payload: CreateWorkItemPayload,
  ): Promise<WorkItemDto> {
    const response = await this.http.post<ApiResponse<WorkItemDto>>(
      `/api/v1/events/${eventId}/collaboration/work-items`,
      payload,
    );
    return unwrap(response?.data, "Unable to create the work item.");
  }

  async updateWorkItem(
    eventId: string,
    { workItemId, ...payload }: UpdateWorkItemPayload,
  ): Promise<WorkItemDto> {
    const response = await this.http.patch<ApiResponse<WorkItemDto>>(
      `/api/v1/events/${eventId}/collaboration/work-items/${workItemId}`,
      payload,
    );
    return unwrap(response?.data, "Unable to update the work item.");
  }

}
