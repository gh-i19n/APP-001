import { HttpAdapter } from "@/lib/http/http-adapter";
import type {
  ApiResponse,
  DependencyType,
  ServiceStatus,
} from "../types/orchestration";
import type {
  LockPlanRequest,
  PlanningSnapshot,
} from "../types/planning-snapshot";

export interface CreatePlanningDependencyPayload {
  readonly upstreamServiceId: string;
  readonly downstreamServiceId: string;
  readonly dependencyType?: DependencyType;
  readonly isBlocking?: boolean;
  readonly lagDays?: number;
  readonly critical?: boolean;
  readonly reason?: string;
}

export interface ChangePlanningServiceStatusPayload {
  readonly status: ServiceStatus;
}

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success" && response.data) return response.data;
  throw new Error(response?.message ?? fallback);
};

export class PlanningSnapshotService {
  constructor(private readonly http: HttpAdapter) {}

  async getSnapshot(eventId: string): Promise<PlanningSnapshot> {
    const response = await this.http.get<ApiResponse<PlanningSnapshot>>(
      `/api/v1/events/${eventId}/planning/snapshot`,
    );
    return unwrap(response?.data, "Unable to load planning snapshot.");
  }

  async addDependency(
    eventId: string,
    payload: CreatePlanningDependencyPayload,
  ): Promise<PlanningSnapshot> {
    const response = await this.http.post<ApiResponse<PlanningSnapshot>>(
      `/api/v1/events/${eventId}/planning/dependencies`,
      payload,
    );
    return unwrap(response?.data, "Unable to add dependency.");
  }

  async removeDependency(
    eventId: string,
    dependencyId: string,
  ): Promise<PlanningSnapshot> {
    const response = await this.http.delete<ApiResponse<PlanningSnapshot>>(
      `/api/v1/events/${eventId}/planning/dependencies/${dependencyId}`,
    );
    return unwrap(response?.data, "Unable to remove dependency.");
  }

  async changeServiceStatus(
    eventId: string,
    serviceId: string,
    payload: ChangePlanningServiceStatusPayload,
  ): Promise<PlanningSnapshot> {
    const response = await this.http.patch<ApiResponse<PlanningSnapshot>>(
      `/api/v1/events/${eventId}/planning/services/${serviceId}/status`,
      payload,
    );
    return unwrap(response?.data, "Unable to change service status.");
  }

  async lockPlan(
    eventId: string,
    payload: LockPlanRequest,
  ): Promise<PlanningSnapshot> {
    const response = await this.http.post<ApiResponse<PlanningSnapshot>>(
      `/api/v1/events/${eventId}/planning/lock`,
      payload,
    );
    return unwrap(response?.data, "Unable to lock plan.");
  }
}
