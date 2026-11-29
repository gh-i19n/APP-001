import { HttpAdapter } from "@/infrastructure/http/http-adapter";
import type { ApiResponse } from "@eventorch/api/contracts/orchestration";

export interface NotificationPreferences {
  readonly notifyOnAssignment: boolean;
  readonly notifyOnEscalation: boolean;
  readonly notifyOnApproachingDeadline: boolean;
  readonly notifyOnOverdue: boolean;
  readonly deadlineWarningDays: number;
}

const unwrap = <T>(response: ApiResponse<T> | undefined, msg: string): T => {
  if (response?.status === "success" && response.data) return response.data;
  throw new Error(response?.message ?? msg);
};

export class NotificationPreferencesService {
  constructor(private readonly http: HttpAdapter) {}

  async get(): Promise<NotificationPreferences> {
    const response = await this.http.get<ApiResponse<NotificationPreferences>>(
      "/api/v1/organization/notification-preferences",
    );
    return unwrap(response?.data, "Unable to load notification preferences.");
  }

  async update(
    prefs: NotificationPreferences,
  ): Promise<NotificationPreferences> {
    const response = await this.http.put<ApiResponse<NotificationPreferences>>(
      "/api/v1/organization/notification-preferences",
      prefs,
    );
    return unwrap(response?.data, "Unable to update notification preferences.");
  }
}
