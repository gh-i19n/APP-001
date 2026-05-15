import { HttpAdapter } from '@/lib/http/http-adapter';
import type { ApiResponse, BlueprintReviewItem } from '../types/orchestration';

const unwrap = <T>(response: ApiResponse<T> | undefined, fallback: string): T => {
  if (response?.status === 'success' && response.data) return response.data;
  throw new Error(response?.message ?? fallback);
};

export class ReviewService {
  constructor(private readonly http: HttpAdapter) {}

  async getReviewItems(eventId: string): Promise<BlueprintReviewItem[]> {
    const response = await this.http.get<ApiResponse<BlueprintReviewItem[]>>(
      `/api/v1/events/${eventId}/review`,
    );
    return unwrap(response?.data, 'Unable to load review items.');
  }

  async updateReviewItem(
    eventId: string,
    itemId: string,
    payload: { readonly detail: string; readonly passed: boolean },
  ): Promise<BlueprintReviewItem> {
    const response = await this.http.patch<ApiResponse<BlueprintReviewItem>>(
      `/api/v1/events/${eventId}/review/${itemId}`,
      payload,
    );
    return unwrap(response?.data, 'Unable to update review item.');
  }
}
