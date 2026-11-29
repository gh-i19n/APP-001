import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import type {
  ActivityEntryDto,
  AddLeadershipCommentPayload,
  AddPackageCommentPayload,
  AddTeamCommentPayload,
  CreateTaskPayload,
  NotificationFeedOptions,
  OrgPlanningIssueDto,
  OrgTaskDto,
  PackageCollaborationDto,
  PackageCommentDto,
  PackageLeadershipDto,
  PackageTeamDto,
  TaskDto,
  UpdateTaskPayload,
  UserNotificationDto,
  UserNotificationFeedDto,
  WorkCommentDto,
} from "@eventorch/api/contracts/collaboration";
import type { ApiResponse } from "@eventorch/api/contracts/orchestration";

function unwrap<T>(response: ApiResponse<T> | undefined, message: string): T {
  if (response?.status === "success" && response.data != null) {
    return response.data;
  }
  throw new Error(response?.message ?? message);
}

export class CollaborationService {
  constructor(private readonly http: HttpAdapter) {}

  async getMyWork(eventId: string): Promise<readonly TaskDto[]> {
    const response = await this.http.get<ApiResponse<readonly TaskDto[]>>(
      `/api/v1/events/${eventId}/collaboration/my-work`,
    );
    return unwrap(response?.data, "Unable to load assigned work.");
  }

  /** Org-wide counterpart to getMyWork — every event in the current org, not just one. */
  async getMyWorkAcrossOrg(): Promise<readonly OrgTaskDto[]> {
    const response = await this.http.get<ApiResponse<readonly OrgTaskDto[]>>(
      `/api/v1/organization/collaboration/my-work`,
    );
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

  /** Loads one package's contextual discussion and factual activity history. */
  async getPackageCollaboration(
    eventId: string,
    packageId: string,
  ): Promise<PackageCollaborationDto> {
    const response = await this.http.get<ApiResponse<PackageCollaborationDto>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/collaboration`,
    );
    return unwrap(
      response?.data,
      "Unable to load package activity and discussion.",
    );
  }

  /** Posts one durable package discussion update. */
  async addPackageComment(
    eventId: string,
    packageId: string,
    payload: AddPackageCommentPayload,
  ): Promise<PackageCommentDto> {
    const response = await this.http.post<ApiResponse<PackageCommentDto>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/collaboration/comments`,
      payload,
    );
    return unwrap(response?.data, "Unable to post the discussion update.");
  }

  /** Corrects the author's current comment version. */
  async editPackageComment(
    eventId: string,
    packageId: string,
    commentId: string,
    expectedVersion: number,
    body: string,
  ): Promise<PackageCommentDto> {
    const response = await this.http.patch<ApiResponse<PackageCommentDto>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/collaboration/comments/${commentId}`,
      { expectedVersion, body },
    );
    return unwrap(response?.data, "Unable to edit the discussion update.");
  }

  /** Removes the author's current comment while retaining its audit tombstone. */
  async deletePackageComment(
    eventId: string,
    packageId: string,
    commentId: string,
    expectedVersion: number,
  ): Promise<PackageCommentDto> {
    const response = await this.http.delete<ApiResponse<PackageCommentDto>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/collaboration/comments/${commentId}`,
      { expectedVersion },
    );
    return unwrap(response?.data, "Unable to remove the discussion update.");
  }

  /** Loads one package's private Lead Planner ↔ Package Lead thread. */
  async getPackageLeadership(
    eventId: string,
    packageId: string,
  ): Promise<PackageLeadershipDto> {
    const response = await this.http.get<ApiResponse<PackageLeadershipDto>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/collaboration/leadership`,
    );
    return unwrap(response?.data, "Unable to load the leadership thread.");
  }

  /** Posts to the leadership thread; the server resolves the counterpart. */
  async addLeadershipComment(
    eventId: string,
    packageId: string,
    payload: AddLeadershipCommentPayload,
  ): Promise<PackageCommentDto> {
    const response = await this.http.post<ApiResponse<PackageCommentDto>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/collaboration/leadership/comments`,
      payload,
    );
    return unwrap(response?.data, "Unable to post the leadership message.");
  }

  /** Corrects the author's current leadership comment version. */
  async editLeadershipComment(
    eventId: string,
    packageId: string,
    commentId: string,
    expectedVersion: number,
    body: string,
  ): Promise<PackageCommentDto> {
    const response = await this.http.patch<ApiResponse<PackageCommentDto>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/collaboration/leadership/comments/${commentId}`,
      { expectedVersion, body },
    );
    return unwrap(response?.data, "Unable to edit the leadership message.");
  }

  /** Removes the author's leadership comment while retaining its audit tombstone. */
  async deleteLeadershipComment(
    eventId: string,
    packageId: string,
    commentId: string,
    expectedVersion: number,
  ): Promise<PackageCommentDto> {
    const response = await this.http.delete<ApiResponse<PackageCommentDto>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/collaboration/leadership/comments/${commentId}`,
      { expectedVersion },
    );
    return unwrap(response?.data, "Unable to remove the leadership message.");
  }

  /** Loads one package's team thread for active package-team members. */
  async getPackageTeam(
    eventId: string,
    packageId: string,
  ): Promise<PackageTeamDto> {
    const response = await this.http.get<ApiResponse<PackageTeamDto>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/collaboration/team`,
    );
    return unwrap(response?.data, "Unable to load the team thread.");
  }

  /** Posts to the team thread; the server resolves the member recipients. */
  async addTeamComment(
    eventId: string,
    packageId: string,
    payload: AddTeamCommentPayload,
  ): Promise<PackageCommentDto> {
    const response = await this.http.post<ApiResponse<PackageCommentDto>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/collaboration/team/comments`,
      payload,
    );
    return unwrap(response?.data, "Unable to post the team message.");
  }

  /** Corrects the author's current team comment version. */
  async editTeamComment(
    eventId: string,
    packageId: string,
    commentId: string,
    expectedVersion: number,
    body: string,
  ): Promise<PackageCommentDto> {
    const response = await this.http.patch<ApiResponse<PackageCommentDto>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/collaboration/team/comments/${commentId}`,
      { expectedVersion, body },
    );
    return unwrap(response?.data, "Unable to edit the team message.");
  }

  /** Removes the author's team comment while retaining its audit tombstone. */
  async deleteTeamComment(
    eventId: string,
    packageId: string,
    commentId: string,
    expectedVersion: number,
  ): Promise<PackageCommentDto> {
    const response = await this.http.delete<ApiResponse<PackageCommentDto>>(
      `/api/v1/events/${eventId}/coordination/packages/${packageId}/collaboration/team/comments/${commentId}`,
      { expectedVersion },
    );
    return unwrap(response?.data, "Unable to remove the team message.");
  }

  async getNotifications(
    eventId?: string,
    options: NotificationFeedOptions = {},
  ): Promise<UserNotificationFeedDto> {
    const params = new URLSearchParams({
      page: String(options.page ?? 0),
      size: String(options.size ?? 25),
      unreadOnly: String(options.unreadOnly ?? false),
    });
    const path = eventId
      ? `/api/v1/events/${eventId}/collaboration/notifications?${params}`
      : `/api/v1/notifications?${params}`;
    const response =
      await this.http.get<ApiResponse<UserNotificationFeedDto>>(path);
    return unwrap(response?.data, "Unable to load notifications.");
  }

  async listTasks(eventId: string, stage?: string): Promise<TaskDto[]> {
    const suffix = stage ? `?stage=${encodeURIComponent(stage)}` : "";
    const response = await this.http.get<ApiResponse<TaskDto[]>>(
      `/api/v1/events/${eventId}/collaboration/tasks${suffix}`,
    );
    return unwrap(response?.data, "Unable to load tasks.");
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
    const response = await this.http.post<ApiResponse<number>>(path, {});
    return unwrap(response?.data, "Unable to mark notifications read.");
  }

  async createTask(
    eventId: string,
    payload: CreateTaskPayload,
  ): Promise<TaskDto> {
    const response = await this.http.post<ApiResponse<TaskDto>>(
      `/api/v1/events/${eventId}/collaboration/tasks`,
      payload,
    );
    return unwrap(response?.data, "Unable to create the task.");
  }

  async updateTask(
    eventId: string,
    { taskId, ...payload }: UpdateTaskPayload,
  ): Promise<TaskDto> {
    const response = await this.http.patch<ApiResponse<TaskDto>>(
      `/api/v1/events/${eventId}/collaboration/tasks/${taskId}`,
      payload,
    );
    return unwrap(response?.data, "Unable to update the task.");
  }
}
