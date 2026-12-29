import type { ApiFailure, ApiSuccess, ErrorCode } from '@mogzit/contracts';
import { env } from './env';

export class ApiError extends Error {
  constructor(
    readonly code: ErrorCode | 'NETWORK',
    message: string,
    readonly fieldErrors: Record<string, string[]> = {},
    readonly requestId?: string,
  ) {
    super(message);
  }
}

/** Cookie-authenticated. Tokens are never stored in web storage (SRS 5). */
export async function api<T>(path: string, init: RequestInit = {}): Promise<ApiSuccess<T>> {
  const headers = new Headers(init.headers);
  if (typeof init.body === 'string') headers.set('content-type', 'application/json');
  let response: Response;
  try {
    response = await fetch(`${env.VITE_API_URL}${path}`, {
      ...init,
      headers,
      credentials: 'include',
    });
  } catch {
    throw new ApiError('NETWORK', 'Check your connection and try again.');
  }
  const body: unknown = await response.json().catch(() => null);
  if (response.ok && body) return body as ApiSuccess<T>;
  const failure = (body as ApiFailure | null)?.error;
  if (!failure) throw new ApiError('INTERNAL', 'Something went wrong.');
  throw new ApiError(failure.code, failure.message, failure.fieldErrors, failure.requestId);
}
