import { Response } from 'express';
import { nowWib } from './date';

export const API_VERSION = '0.0.1';

export interface PaginationMeta {
  total: number;
  per_page: number;
  current_page: number;
  last_page: number;
  has_more: boolean;
}

export interface ApiResponseBody<T = unknown> {
  code: number;
  message: string;
  data: T;
  timestamp: string;
  version: string;
}

export interface PaginatedData<T = unknown> {
  items: T[];
  pagination: PaginationMeta;
}

function getTimestamp(): string {
  return nowWib().format('YYYY-MM-DDTHH:mm:ssZ');
}

export function buildPaginationMeta(
  total: number,
  page: number,
  perPage: number
): PaginationMeta {
  const lastPage = Math.max(1, Math.ceil(total / perPage));
  return {
    total,
    per_page: perPage,
    current_page: page,
    last_page: lastPage,
    has_more: page < lastPage,
  };
}

/**
 * Standard success response.
 */
export function successResponse<T = null>(
  res: Response,
  data: T = null as T,
  message = 'success',
  code = 200
): Response<ApiResponseBody<T>> {
  return res.status(code).json({
    code,
    message,
    data,
    timestamp: getTimestamp(),
    version: API_VERSION,
  });
}

/**
 * Standard error response.
 */
export function errorResponse<T = null>(
  res: Response,
  message: string,
  code = 400,
  data: T = null as T
): Response<ApiResponseBody<T>> {
  return res.status(code).json({
    code,
    message,
    data,
    timestamp: getTimestamp(),
    version: API_VERSION,
  });
}

/**
 * Standard paginated list response.
 */
export function paginatedResponse<T>(
  res: Response,
  items: T[],
  total: number,
  page: number,
  perPage: number,
  message = 'success',
  code = 200
): Response<ApiResponseBody<PaginatedData<T>>> {
  return successResponse(
    res,
    {
      items,
      pagination: buildPaginationMeta(total, page, perPage),
    },
    message,
    code
  );
}
