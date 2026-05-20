import { HttpAdapter } from '@/lib/http/http-adapter';
import type {
  ApiResponse,
  DependencyType,
  PlanComplexity,
  ServiceTiming,
} from '../types/orchestration';

export interface GeneratePlanPayload {
  readonly attendeeCount?: number;
  readonly complexity?: PlanComplexity;
  readonly planningBudget?: number;
  readonly includeBudgetEstimates?: boolean;
}

export interface PlanGeneratedServiceApiItem {
  readonly id: string;
  readonly code: string;
  readonly name: string;
  readonly timing: ServiceTiming;
  readonly budgetPlanned: number | null;
  readonly created: boolean;
}

export interface PlanGeneratedDependencyApiItem {
  readonly id: string;
  readonly upstreamServiceId: string;
  readonly downstreamServiceId: string;
  readonly dependencyType: DependencyType;
  readonly blocking: boolean;
  readonly lagDays: number;
  readonly created: boolean;
}

export interface PlanGenerationApiResult {
  readonly createdServices: number;
  readonly skippedServices: number;
  readonly createdDependencies: number;
  readonly skippedDependencies: number;
  readonly services: readonly PlanGeneratedServiceApiItem[];
  readonly dependencies: readonly PlanGeneratedDependencyApiItem[];
}

const unwrap = <T>(response: ApiResponse<T> | undefined, fallback: string): T => {
  if (response?.status === 'success' && response.data) return response.data;
  throw new Error(response?.message ?? fallback);
};

export class PlanEngineService {
  constructor(private readonly http: HttpAdapter) {}

  async generate(
    eventId: string,
    payload: GeneratePlanPayload,
  ): Promise<PlanGenerationApiResult> {
    const response = await this.http.post<ApiResponse<PlanGenerationApiResult>>(
      `/api/v1/events/${eventId}/plan-engine/generate`,
      payload,
    );
    return unwrap(response?.data, 'Unable to generate plan.');
  }
}
