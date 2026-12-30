import type { LoginInput, LoginResponse, SessionResponse, SessionUser } from '@mogzit/contracts';
import { useEffect, useSyncExternalStore } from 'react';
import { api, ApiError, configureAuth } from '../../lib/api';

export type Session =
  /** `error` means the server could not be asked, not that nobody is signed in. */
  | { status: 'unknown' | 'loading' | 'error' }
  | { status: 'anonymous'; signedOut?: boolean }
  | { status: 'authenticated'; user: SessionUser };

let session: Session = { status: 'unknown' };
// Memory only. A reload gets a new one from the refresh cookie.
let accessToken: string | null = null;
let refreshing: Promise<boolean> | null = null;
const listeners = new Set<() => void>();

function set(next: Session) {
  session = next;
  listeners.forEach((listener) => listener());
}

function accept({ accessToken: token, user }: SessionResponse) {
  accessToken = token;
  set({ status: 'authenticated', user });
}

function end(signedOut = false) {
  accessToken = null;
  set({ status: 'anonymous', signedOut });
}

/** Tabs share one refresh cookie, so they take turns: a token used twice ends the session. */
function exclusively<T>(work: () => Promise<T>): Promise<T> {
  return navigator.locks ? (navigator.locks.request('mogzit.auth', work) as Promise<T>) : work();
}

const post = <T>(path: string, body?: object) =>
  api<T>(path, { method: 'POST', body: body && JSON.stringify(body) });

export function refreshSession(): Promise<boolean> {
  refreshing ??= exclusively(async () => {
    try {
      accept((await post<SessionResponse>('/auth/refresh')).data);
      return true;
    } catch (error) {
      const rejected =
        error instanceof ApiError &&
        (error.code === 'UNAUTHENTICATED' || error.code === 'FORBIDDEN');
      if (rejected) end();
      // An outage does not sign anyone out.
      else if (session.status !== 'authenticated') set({ status: 'error' });
      return false;
    }
  }).finally(() => {
    refreshing = null;
  });
  return refreshing;
}

configureAuth({ token: () => accessToken, refresh: refreshSession });

export async function signIn(input: LoginInput): Promise<LoginResponse> {
  const { data } = await exclusively(() => post<LoginResponse>('/auth/login', input));
  if (data.status === 'authenticated') accept(data);
  return data;
}

/** Throws if the server was not reached: the session is then still live. */
export async function signOut() {
  await exclusively(() => post('/auth/logout'));
  end(true);
}

export async function signOutEverywhere() {
  // Not inside the lock: an expired access token is refreshed on the way.
  await post('/auth/logout-all');
  end(true);
}

export function restoreSession() {
  set({ status: 'loading' });
  void refreshSession();
}

const subscribe = (listener: () => void) => {
  listeners.add(listener);
  return () => listeners.delete(listener);
};

/** `restore` asks the server who is signed in, the first time a screen needs to know. */
export function useSession({ restore = false } = {}): Session {
  const current = useSyncExternalStore(subscribe, () => session);
  useEffect(() => {
    if (restore && session.status === 'unknown') restoreSession();
  }, [restore]);
  return current;
}

/** For tests. */
export function resetSession() {
  accessToken = null;
  refreshing = null;
  set({ status: 'unknown' });
}
