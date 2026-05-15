import { HttpAdapter } from '@/lib/http/http-adapter';
import type { ApiResponse, PlanningRisk } from '../types/orchestration';

const unwrap = <T>(response: ApiResponse<T> | undefined, fallback: string): T => {
  if (response?.status === 'success' && response.data) return response.data;
  throw new Error(response?.message ?? fallback);
};

export class RisksService {
  constructor(private readonly http: HttpAdapter) {}

  async getRisks(eventId: string): Promise<PlanningRisk[]> {
    const response = await this.http.get<ApiResponse<PlanningRisk[]>>(
      `/api/v1/events/${eventId}/risks`,
    );
    return unwrap(response?.data, 'Unable to load risks.');
  }
}
