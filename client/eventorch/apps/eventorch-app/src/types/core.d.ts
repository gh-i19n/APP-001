declare global {
  /** Generic data item type for flexible object structures */
  type DataItem = Record<string, unknown>;

  /** Pagination metadata */
  interface PaginationMetadata {
    total: number;
    page: number;
    limit: number;
    totalPages: number;
    hasNextPage: boolean;
    hasPreviousPage: boolean;
  }
  /** Generic API response wrapper */
  interface ApiResponse<T> {
    success: boolean;
    data: T;
  }

  /** Paginated API response wrapper */
  type PaginatedApiResponse<T> = ApiResponse<{
    items: T[];
    metadata: PaginationMetadata;
  }>;

  // ============================================================================
  // HTTP AND API TYPES
  // ============================================================================

  /** HTTP response wrapper */
  interface HttpResponse<T> {
    data: T;
    status: number;
  }

  /** Query parameters type */
  type QueryParameters = Record<string, string | number | boolean>;

  /** Headers type for HTTP requests */
  type HttpHeaders = Record<string, string>;

  // ============================================================================
  // FILTER AND QUERY TYPES
  // ============================================================================

  /** Generic filters interface */
  interface Filters {
    page?: number | string;
    limit?: number;
    search?: string;
    status?: string;
    start_date?: string;
    end_date?: string;
    sort?: string;
    sortBy?: string;
    role?: string;
    teamId?: string;
    parentId?: string;
    roleId?: string;
    employeeId?: string;
    payProfileId?: string;
    permission?: string;
  }

  interface Timestamp {
    createdAt: string;
    updatedAt: string;
  }
}

export {};
