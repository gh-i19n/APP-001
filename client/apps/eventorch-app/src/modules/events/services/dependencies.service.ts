import { HttpAdapter } from '@/lib/http/http-adapter';
import type { ApiResponse, DependencyType } from '../types/orchestration';

export interface DependencyApiItem {
  readonly id: string;
  readonly upstreamServiceId: string;
  readonly downstreamServiceId: string;
  readonly dependencyType: DependencyType;
  readonly isBlocking: boolean;
  readonly lagDays: number;
}

export interface CreateDependencyPayload {
  readonly upstreamServiceId: string;
  readonly downstreamServiceId: string;
  readonly dependencyType?: DependencyType;
  readonly isBlocking?: boolean;
  readonly lagDays?: number;
}

const unwrap = <T>(response: ApiResponse<T> | undefined, fallback: string): T => {
  if (response?.status === 'success' && response.data) return response.data;
  throw new Error(response?.message ?? fallback);
};

export class DependenciesService {
  constructor(private readonly http: HttpAdapter) {}

  async listByEvent(eventId: string): Promise<DependencyApiItem[]> {
    const response = await this.http.get<ApiResponse<DependencyApiItem[]>>(
      `/api/v1/events/${eventId}/dependencies`,
    );
    return unwrap(response?.data, 'Unable to load dependencies.');
  }

  async create(eventId: string, payload: CreateDependencyPayload): Promise<DependencyApiItem> {
    const response = await this.http.post<ApiResponse<DependencyApiItem>>(
      `/api/v1/events/${eventId}/dependencies`,
      payload,
    );
    return unwrap(response?.data, 'Unable to create dependency.');
  }

  async delete(eventId: string, dependencyId: string): Promise<void> {
    await this.http.delete(`/api/v1/events/${eventId}/dependencies/${dependencyId}`);
  }
}
