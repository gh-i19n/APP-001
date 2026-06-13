import { HttpAdapter } from "@/lib/http/http-adapter";
import type { ApiResponse } from "../types/orchestration";
import type { EventCapability } from "../types/corporate-planning";
import type { EventToolView } from "../types/tools";

const unwrap = <T>(
  response: ApiResponse<T> | undefined,
  fallback: string,
): T => {
  if (response?.status === "success" && response.data != null)
    return response.data;
  throw new Error(response?.message ?? fallback);
};

export class ToolsService {
  constructor(private readonly http: HttpAdapter) {}

  async listTools(eventId: string): Promise<EventToolView[]> {
    const response = await this.http.get<ApiResponse<EventToolView[]>>(
      `/api/v1/planning/events/${eventId}/tools`,
    );
    return unwrap(response?.data, "Unable to load tools.");
  }

  async listByCapability(
    eventId: string,
    capability: EventCapability,
  ): Promise<EventToolView[]> {
    const response = await this.http.get<ApiResponse<EventToolView[]>>(
      `/api/v1/planning/events/${eventId}/tools/capability/${capability}`,
    );
    return unwrap(response?.data, "Unable to load tools.");
  }

  async activate(eventId: string, toolId: string): Promise<EventToolView> {
    const response = await this.http.post<ApiResponse<EventToolView>>(
      `/api/v1/planning/events/${eventId}/tools/${toolId}/activate`,
      {},
    );
    return unwrap(response?.data, "Unable to activate tool.");
  }

  async deactivate(eventId: string, toolId: string): Promise<void> {
    await this.http.delete<void>(
      `/api/v1/planning/events/${eventId}/tools/${toolId}`,
    );
  }
}
