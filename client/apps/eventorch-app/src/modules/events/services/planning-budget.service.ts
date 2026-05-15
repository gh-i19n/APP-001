import { HttpAdapter } from '@/lib/http/http-adapter';
import type { ApiResponse, BudgetLine } from '../types/orchestration';

export interface BudgetSummary {
  readonly totalPlanned: number;
  readonly totalActual: number;
  readonly totalVariance: number;
  readonly lines: readonly BudgetLine[];
}

const unwrap = <T>(response: ApiResponse<T> | undefined, fallback: string): T => {
  if (response?.status === 'success' && response.data) return response.data;
  throw new Error(response?.message ?? fallback);
};

export class PlanningBudgetService {
  constructor(private readonly http: HttpAdapter) {}

  async getBudget(eventId: string): Promise<BudgetSummary> {
    const response = await this.http.get<ApiResponse<BudgetSummary>>(
      `/api/v1/events/${eventId}/budget`,
    );
    return unwrap(response?.data, 'Unable to load budget.');
  }
}
