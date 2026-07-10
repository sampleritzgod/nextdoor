/** Shared TypeScript types used across the application. */

export type ID = string;

export type Timestamp = string;

export type PaginationParams = {
  page: number;
  limit: number;
};

export type PaginatedResponse<T> = {
  data: T[];
  total: number;
  page: number;
  limit: number;
  hasMore: boolean;
};

export type ApiResponse<T> = {
  data: T;
  success: boolean;
  message?: string;
};

export type ApiError = {
  code: string;
  message: string;
  details?: Record<string, string[]>;
};
