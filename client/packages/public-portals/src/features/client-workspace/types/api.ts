export interface ApiResponse<T> {
  readonly status: string;
  readonly message?: string;
  readonly data: T | null;
}
