import { HttpAdapter } from '@/lib/http/http-adapter';
import type {
  ApiResponse,
  DependencyType,
  EventType,
  PlanComplexity,
  ServiceTiming,
} from '../types/orchestration';

export interface GeneratePlanPayload {
  readonly attendeeCount?: number;
  readonly complexity?: PlanComplexity;
  readonly planningBudget?: number;
  readonly includeBudgetEstimates?: boolean;
}

export interface PlanAgentDraft {
  readonly eventType: EventType | null;
  readonly location: string | null;
  readonly attendeeCount: number | null;
  readonly planningBudget: number | null;
  readonly eventDate: string | null;
  readonly complexity: PlanComplexity | null;
  readonly customServices: readonly string[];
}

export interface PlanAgentRecommendation {
  readonly name: string;
  readonly reason: string;
  readonly estimatedBudget: number | null;
  readonly required: boolean;
  readonly source: string;
}

export interface ContinuePlanAgentPayload {
  readonly message: string;
  readonly draft?: PlanAgentDraft | null;
}

export interface ContinuePlanAgentResult {
  readonly draft: PlanAgentDraft;
  readonly reply: string;
  readonly nextQuestion: string | null;
  readonly readyForPlan: boolean;
  readonly missingFields: readonly string[];
  readonly recommendedServices: readonly PlanAgentRecommendation[];
  readonly budgetNotes: readonly string[];
  readonly plannerQuestions: readonly string[];
  readonly aiProvider: string;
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

  async continueAgent(
    payload: ContinuePlanAgentPayload,
  ): Promise<ContinuePlanAgentResult> {
    const response = await this.http.post<ApiResponse<ContinuePlanAgentResult>>(
      '/api/v1/plan-agent/continue',
      payload,
    );
    return unwrap(response?.data, 'Unable to continue planning conversation.');
  }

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
