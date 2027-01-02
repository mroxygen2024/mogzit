import type { UserRole } from '@mogzit/contracts';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '../../components/ui';
import { api } from '../../lib/api';
import { routes } from '../../routes/router';
import { destination } from './guards';
import { resetSession } from './session';

const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status });
const ok = (data: object) => reply(200, { data, meta: {} });
const failure = (status: number, code: string) =>
  reply(status, { error: { code, message: 'x', fieldErrors: {}, requestId: 'r' } });
const signedIn = (role: UserRole, accessToken = 'access-1') => ({
  status: 'authenticated',
  accessToken,
  expiresInSeconds: 900,
  user: { id: 'u', name: 'Synthetic Person', role },
});
const anonymous = () => failure(401, 'UNAUTHENTICATED');

/** Answers each path from its own queue; the last answer repeats. */
function server(answers: Record<string, (() => Response)[]>) {
  const fetch = vi.fn(async (url: string, _init?: RequestInit) => {
    const queue = answers[url.replace('/api/v1', '')]!;
    return (queue.length > 1 ? queue.shift()! : queue[0]!)();
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function open(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <ToastProvider>
        <RouterProvider router={router} />
      </ToastProvider>
    </QueryClientProvider>,
  );
  return router;
}

const heading = (name: string) => screen.findByRole('heading', { level: 1, name });
const location = (router: ReturnType<typeof open>) =>
  router.state.location.pathname + router.state.location.search;

async function fillSignIn() {
  const user = userEvent.setup();
  await user.type(await screen.findByLabelText('Mobile number'), '0911000000');
  await user.type(screen.getByLabelText('Password'), 'synthetic passphrase{Enter}');
  return user;
}

afterEach(() => {
  vi.unstubAllGlobals();
  resetSession();
  localStorage.clear();
  sessionStorage.clear();
});

describe('sign-in screen (AUTH-03)', () => {
  it('supports autofill, password reveal and local validation', async () => {
    const fetch = server({ '/auth/refresh': [anonymous] });
    open('/sign-in');
    const phone = await screen.findByLabelText('Mobile number');
    expect(phone).toHaveAttribute('autocomplete', 'username');
    const password = screen.getByLabelText('Password');
    expect(password).toHaveAttribute('autocomplete', 'current-password');
    await userEvent.click(screen.getByRole('checkbox', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }));
    expect(await screen.findByText('Enter your password.')).toBeInTheDocument();
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it('returns to the page asked for and stores no token', async () => {
    server({
      '/auth/refresh': [anonymous],
      '/auth/login': [() => ok(signedIn('nanny'))],
    });
    const router = open('/nanny/jobs?page=2');
    expect(await screen.findByText(/continue to the page you asked for/)).toBeInTheDocument();
    await fillSignIn();
    expect(await heading('Jobs')).toBeInTheDocument();
    expect(location(router)).toBe('/nanny/jobs?page=2');
    expect(JSON.stringify([localStorage, sessionStorage])).not.toContain('access-1');
  });

  it.each([
    [401, 'UNAUTHENTICATED', /phone number or password is wrong/],
    [429, 'RATE_LIMITED', /Wait 15 minutes/],
    [403, 'FORBIDDEN', /account is not available/],
  ])('explains a %i answer', async (status, code, message) => {
    server({ '/auth/refresh': [anonymous], '/auth/login': [() => failure(status, code)] });
    open('/sign-in');
    await fillSignIn();
    expect(await screen.findByText(message)).toBeInTheDocument();
  });

  it('sends an unverified account to code entry', async () => {
    const challenge = {
      challengeId: '00000000-0000-4000-8000-000000000000',
      maskedPhone: '+251 ••• ••• 000',
      expiresInSeconds: 300,
      resendAfterSeconds: 60,
    };
    server({
      '/auth/refresh': [anonymous],
      '/auth/login': [() => ok({ status: 'verification_required', challenge })],
    });
    open('/sign-in');
    await fillSignIn();
    expect(await screen.findByLabelText('6-digit code')).toBeInTheDocument();
  });
});

describe('protected routes', () => {
  it('restores the session without showing the sign-in screen', async () => {
    server({ '/auth/refresh': [() => ok(signedIn('family'))] });
    const router = open('/family/bookings');
    expect(screen.queryByLabelText('Password')).not.toBeInTheDocument();
    expect(await heading('Bookings')).toBeInTheDocument();
    expect(location(router)).toBe('/family/bookings');
  });

  it.each([
    ['family', '/admin/users', '/family'],
    ['nanny', '/family', '/nanny'],
    ['admin', '/nanny/jobs', '/admin'],
    ['family', '/sign-in', '/family'],
  ] as const)('moves a %s from %s to %s', async (role, path, home) => {
    server({ '/auth/refresh': [() => ok(signedIn(role))] });
    const router = open(path);
    await vi.waitFor(() => expect(location(router)).toBe(home));
  });

  it('offers a retry, not sign-in, when the server cannot be reached', async () => {
    server({
      '/auth/refresh': [() => new Response('', { status: 502 }), () => ok(signedIn('family'))],
    });
    open('/family');
    await userEvent.click(await screen.findByRole('button', { name: 'Try again' }));
    expect(await heading('Home')).toBeInTheDocument();
  });

  it('only returns to paths inside the role’s own area', () => {
    expect(destination('family', '/family/profile')).toBe('/family/profile');
    for (const from of ['/admin', '/familyx', 'https://attacker.example', '//x', undefined]) {
      expect(destination('family', from)).toBe('/family');
    }
  });
});

describe('session use', () => {
  it('refreshes an expired access token once and repeats the request', async () => {
    const fetch = server({
      '/auth/refresh': [() => ok(signedIn('family')), () => ok(signedIn('family', 'access-2'))],
      '/things': [anonymous, () => ok({ done: true })],
    });
    open('/family/explore');
    await heading('Explore');
    await expect(api('/things')).resolves.toMatchObject({ data: { done: true } });
    const sent = fetch.mock.calls.map(([, init]) =>
      new Headers(init!.headers).get('authorization'),
    );
    expect(sent).toEqual([null, 'Bearer access-1', 'Bearer access-1', 'Bearer access-2']);
  });

  it('signs out from the account menu', async () => {
    server({
      '/auth/refresh': [() => ok(signedIn('family'))],
      '/auth/logout': [() => ok({ signedOut: true })],
    });
    const router = open('/family');
    await userEvent.click(await screen.findByRole('button', { name: 'Account' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    expect(await screen.findByLabelText('Password')).toBeInTheDocument();
    expect(router.state.location.state).toBeNull();
  });

  it('stays signed in when sign-out does not reach the server', async () => {
    server({
      '/auth/refresh': [() => ok(signedIn('family'))],
      '/auth/logout': [
        () => {
          throw new TypeError('offline');
        },
      ],
    });
    open('/family');
    await userEvent.click(await screen.findByRole('button', { name: 'Account' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out' }));
    expect(await screen.findByText('Check your connection and try again.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Account' })).toBeInTheDocument();
  });

  it('confirms before signing out everywhere', async () => {
    const fetch = server({
      '/auth/refresh': [() => ok(signedIn('family'))],
      '/auth/logout-all': [() => ok({ signedOut: true })],
    });
    open('/family/explore');
    await userEvent.click(await screen.findByRole('button', { name: 'Account' }));
    await userEvent.click(screen.getByRole('menuitem', { name: 'Sign out on all devices' }));
    expect(fetch).toHaveBeenCalledTimes(1);
    await userEvent.click(screen.getByRole('button', { name: 'Sign out everywhere' }));
    expect(await screen.findByLabelText('Password')).toBeInTheDocument();
  });
});
