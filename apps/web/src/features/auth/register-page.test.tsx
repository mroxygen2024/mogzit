import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { authRoutes } from './routes';

const open = () =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={createMemoryRouter(authRoutes, { initialEntries: ['/register'] })} />
    </QueryClientProvider>,
  );

const reply = (status: number, body: object) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));
const challenge = {
  challengeId: '00000000-0000-4000-8000-000000000000',
  expiresInSeconds: 300,
  resendAfterSeconds: 60,
};
const failure = (code: string, fieldErrors = {}) => ({
  error: { code, message: 'x', fieldErrors, requestId: 'r' },
});

async function fillDetails() {
  const user = userEvent.setup();
  await user.click(screen.getByRole('radio', { name: 'Find childcare' }));
  await user.type(screen.getByLabelText('Full name'), 'Synthetic Person');
  await user.type(screen.getByLabelText('Mobile number'), '0911000000');
  await user.type(screen.getByLabelText('Password'), 'synthetic passphrase');
  await user.click(screen.getByRole('button', { name: 'Send code' }));
  return user;
}

afterEach(() => {
  vi.unstubAllGlobals();
  sessionStorage.clear();
});

describe('registration screen', () => {
  it('shows inline errors without calling the API', async () => {
    const fetch = vi.fn();
    vi.stubGlobal('fetch', fetch);
    open();
    await userEvent.click(screen.getByRole('button', { name: 'Send code' }));
    expect(await screen.findByText('Choose one option.')).toBeInTheDocument();
    expect(screen.getByLabelText('Mobile number')).toHaveAttribute('aria-invalid', 'true');
    expect(fetch).not.toHaveBeenCalled();
  });

  it('verifies the phone and offers sign-in', async () => {
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockImplementationOnce(() => reply(202, { data: challenge, meta: {} }))
        .mockImplementationOnce(() => reply(422, failure('VALIDATION_FAILED', { code: ['wrong'] })))
        .mockImplementationOnce(() => reply(200, { data: { verified: true }, meta: {} })),
    );
    open();
    const user = await fillDetails();
    const code = await screen.findByLabelText('6-digit code');
    expect(sessionStorage.getItem('mogzit.signup')).not.toMatch(/911|passphrase/);
    expect(screen.getByRole('button', { name: 'Send a new code' })).toBeDisabled();
    await user.type(code, '123456');
    await user.click(screen.getByRole('button', { name: 'Verify phone' }));
    expect(await screen.findByText('That code is wrong or has expired.')).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Verify phone' }));
    expect(await screen.findByRole('heading', { name: 'Phone verified' })).toBeInTheDocument();
    expect(sessionStorage.getItem('mogzit.signup')).toBeNull();
  });

  it('resumes the code step after a reload', () => {
    sessionStorage.setItem(
      'mogzit.signup',
      JSON.stringify({ challengeId: challenge.challengeId, resendAt: 0 }),
    );
    open();
    expect(screen.getByLabelText('6-digit code')).toBeInTheDocument();
  });

  it('reports a network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    open();
    await fillDetails();
    expect(await screen.findByRole('alert')).toHaveTextContent('Check your connection');
  });
});
