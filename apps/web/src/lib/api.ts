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

interface Auth {
  /** Held in memory by the auth feature. */
  token: () => string | null;
  /** Resolves true when a new access token is available. */
  refresh: () => Promise<boolean>;
}

let auth: Auth | null = null;
export const configureAuth = (value: Auth) => {
  auth = value;
};

// A 401 from these is the answer itself, not an expired access token.
const NO_RETRY = ['/auth/login', '/auth/refresh'];

/** Tokens are never stored in web storage (SRS 5): the refresh token is an HttpOnly cookie. */
export async function api<T>(
  path: string,
  init: RequestInit = {},
  retried = false,
): Promise<ApiSuccess<T>> {
  const headers = new Headers(init.headers);
  const token = auth?.token();
  if (token) headers.set('authorization', `Bearer ${token}`);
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
  if (response.status === 401 && token && !retried && !NO_RETRY.includes(path)) {
    if (await auth!.refresh()) return api<T>(path, init, true);
  }
  return unwrap<T>(response.ok, await response.json().catch(() => null));
}

function unwrap<T>(ok: boolean, body: unknown): ApiSuccess<T> {
  if (ok && body) return body as ApiSuccess<T>;
  const failure = (body as ApiFailure | null)?.error;
  if (!failure) throw new ApiError('INTERNAL', 'Something went wrong.');
  throw new ApiError(failure.code, failure.message, failure.fieldErrors, failure.requestId);
}

/** Sends one file and reports progress from 0 to 100, which fetch cannot do. */
export async function uploadFile<T>(
  path: string,
  file: Blob,
  onProgress: (percent: number) => void,
  retried = false,
): Promise<ApiSuccess<T>> {
  const token = auth?.token();
  const { status, body } = await new Promise<{ status: number; body: unknown }>(
    (resolve, reject) => {
      const request = new XMLHttpRequest();
      request.open('POST', `${env.VITE_API_URL}${path}`);
      request.withCredentials = true;
      request.responseType = 'json';
      request.setRequestHeader('content-type', file.type);
      if (token) request.setRequestHeader('authorization', `Bearer ${token}`);
      request.upload.onprogress = (event) => {
        if (event.lengthComputable) onProgress(Math.round((event.loaded / event.total) * 100));
      };
      request.onload = () => resolve({ status: request.status, body: request.response });
      request.onerror = () =>
        reject(new ApiError('NETWORK', 'Check your connection and try again.'));
      request.send(file);
    },
  );
  if (status === 401 && token && !retried && (await auth!.refresh())) {
    return uploadFile<T>(path, file, onProgress, true);
  }
  return unwrap<T>(status >= 200 && status < 300, body);
}
