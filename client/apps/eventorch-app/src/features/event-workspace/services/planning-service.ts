import { loadEventSnapshot } from "@/shared/event-context/load-event-snapshot";
import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import type {
  PlanImpactPreviewResponse,
  PlanningDashboardSnapshot,
} from "@eventorch/api/contracts/corporate-planning";
import type { ApiResponse } from "@eventorch/api/contracts/orchestration";
import { unwrapApiData as unwrap } from "@eventorch/api/responses";

export class EventWorkspacePlanningService {
  constructor(private readonly http: HttpAdapter) {}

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
    return loadEventSnapshot(this.http, eventId);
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
