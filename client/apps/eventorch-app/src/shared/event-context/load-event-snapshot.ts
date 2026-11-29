import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import type { PlanningDashboardSnapshot } from "@eventorch/api/contracts/corporate-planning";
import type { ApiResponse } from "@eventorch/api/contracts/orchestration";
import { unwrapApiData as unwrap } from "@eventorch/api/responses";

export async function loadEventSnapshot(
  http: HttpAdapter,
  eventId: string,
): Promise<PlanningDashboardSnapshot> {
  const response = await http.get<ApiResponse<PlanningDashboardSnapshot>>(
    `/api/v1/planning/plans/events/${eventId}/dashboard-snapshot`,
  );
  return unwrap(response?.data, "Unable to get planning dashboard snapshot.");
}
