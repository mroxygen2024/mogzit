import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { routes } from '../../routes/router';
import { resetSession } from './session';

const reply = (status: number, body: object) => new Response(JSON.stringify(body), { status });
const ok = (data: object) => reply(200, { data, meta: {} });
const failure = (status: number, code: string, fieldErrors = {}) =>
  reply(status, { error: { code, message: 'x', fieldErrors, requestId: 'r' } });

const challenge = {
  challengeId: '00000000-0000-4000-8000-000000000002',
  maskedPhone: '+251 ••• ••• 000',
  expiresInSeconds: 300,
  resendAfterSeconds: 60,
};

/** Answers each path from its own queue; the last answer repeats. */
function server(answers: Record<string, (() => Response)[]> = {}) {
  const all: typeof answers = {
    '/auth/refresh': [() => failure(401, 'UNAUTHENTICATED')],
    '/auth/password/forgot': [() => ok(challenge)],
    '/auth/password/verify': [() => ok({ resetToken: 'synthetic-token', expiresInSeconds: 600 })],
    '/auth/password/reset': [() => ok({ reset: true })],
    ...answers,
  };
  const fetch = vi.fn(async (url: string, _init?: RequestInit) => {
    const queue = all[url.replace('/api/v1', '')]!;
    return (queue.length > 1 ? queue.shift()! : queue[0]!)();
  });
  vi.stubGlobal('fetch', fetch);
  return fetch;
}

function open(path = '/forgot-password') {
  const router = createMemoryRouter(routes, { initialEntries: [path] });
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={router} />
    </QueryClientProvider>,
  );
  return userEvent.setup();
}

async function toPasswordStep(user: ReturnType<typeof userEvent.setup>) {
  await user.type(await screen.findByLabelText('Mobile number'), '0911000000{Enter}');
  await user.type(await screen.findByLabelText('6-digit code'), '123 456{Enter}');
  return screen.findByLabelText('New password');
}

const stored = () => JSON.stringify([{ ...sessionStorage }, { ...localStorage }]);

afterEach(() => {
  vi.unstubAllGlobals();
  resetSession();
  localStorage.clear();
  sessionStorage.clear();
});

describe('password recovery screens (AUTH-04)', () => {
  it('is reached from sign-in', async () => {
    server();
    const user = open('/sign-in');
    await user.click(await screen.findByRole('link', { name: 'Forgot password?' }));
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Reset your password' }),
    ).toBeInTheDocument();
  });

  it('goes from number to code to new password to success, storing no secret', async () => {
    const fetch = server();
    const user = open();
    const password = await toPasswordStep(user);
    expect(screen.getByText('Step 3 of 3: new password')).toBeInTheDocument();
    expect(password).toHaveFocus();
    expect(password).toHaveAttribute('autocomplete', 'new-password');
    expect(stored()).not.toContain('synthetic-token');
    await user.click(screen.getByRole('checkbox', { name: 'Show password' }));
    expect(password).toHaveAttribute('type', 'text');

    await user.type(password, 'synthetic passphrase');
    await user.type(screen.getByLabelText('Confirm new password'), 'synthetic passphrase{Enter}');
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Password changed' }),
    ).toHaveFocus();
    expect(screen.getByRole('link', { name: 'Go to sign in' })).toHaveAttribute('href', '/sign-in');
    expect(JSON.parse(String(fetch.mock.calls.at(-1)![1]!.body))).toEqual({
      resetToken: 'synthetic-token',
      password: 'synthetic passphrase',
      confirmPassword: 'synthetic passphrase',
    });
    expect(stored()).not.toContain('passphrase');
  });

  it('validates the password inline before sending it', async () => {
    const fetch = server();
    const user = open();
    await user.type(await toPasswordStep(user), 'short');
    await user.type(screen.getByLabelText('Confirm new password'), 'different{Enter}');
    expect(await screen.findByText('Use 12 to 72 characters.')).toBeInTheDocument();
    expect(screen.getByText(/The passwords do not match/)).toBeInTheDocument();
    expect(fetch.mock.calls.map(([url]) => url)).not.toContain('/api/v1/auth/password/reset');
  });

  it('shows a wrong code and lets the person try again', async () => {
    server({
      '/auth/password/verify': [() => failure(422, 'VALIDATION_FAILED', { code: ['x'] })],
    });
    const user = open();
    await user.type(await screen.findByLabelText('Mobile number'), '0911000000{Enter}');
    expect(await screen.findByText(/If this number has an account/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Send a new code' })).toBeDisabled();
    await user.type(screen.getByLabelText('6-digit code'), '000000{Enter}');
    expect(await screen.findByText(/That code is wrong or has expired/)).toBeInTheDocument();
  });

  it('offers to start again when the reset has expired', async () => {
    server({ '/auth/password/reset': [() => failure(404, 'NOT_FOUND')] });
    const user = open();
    await user.type(await toPasswordStep(user), 'synthetic passphrase');
    await user.type(screen.getByLabelText('Confirm new password'), 'synthetic passphrase{Enter}');
    expect(await screen.findByRole('alert')).toHaveTextContent('This password reset has expired');
    await user.click(screen.getByRole('button', { name: 'Start again' }));
    expect(screen.getByLabelText('Mobile number')).toBeInTheDocument();
  });
});
