import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { authRoutes } from './routes';
import { saveDraft } from './signup-draft';

const open = (path = '/register') =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <RouterProvider router={createMemoryRouter(authRoutes, { initialEntries: [path] })} />
    </QueryClientProvider>,
  );

const reply = (status: number, body: object) =>
  Promise.resolve(new Response(JSON.stringify(body), { status }));
const challenge = {
  challengeId: '00000000-0000-4000-8000-000000000000',
  maskedPhone: '+251 ••• ••• 000',
  expiresInSeconds: 300,
  resendAfterSeconds: 60,
};
const failure = (code: string, fieldErrors = {}) => ({
  error: { code, message: 'x', fieldErrors, requestId: 'r' },
});

async function fillDetails(role = 'Find childcare') {
  const user = userEvent.setup();
  await user.click(screen.getByRole('radio', { name: role }));
  await user.type(screen.getByLabelText('Full name'), 'Synthetic Person');
  await user.type(screen.getByLabelText('Mobile number'), '0911000000');
  await user.type(screen.getByLabelText('Password'), 'synthetic passphrase');
  await user.click(screen.getByRole('checkbox', { name: /I agree/ }));
  await user.click(screen.getByRole('button', { name: 'Send code' }));
  return user;
}

beforeEach(() => saveDraft({}));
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
    expect(screen.getByRole('checkbox', { name: /I agree/ })).toHaveAttribute(
      'aria-invalid',
      'true',
    );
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
    expect(await screen.findByText(/That code is wrong or has expired/)).toBeInTheDocument();
    await user.click(screen.getByRole('button', { name: 'Verify phone' }));
    expect(await screen.findByRole('heading', { name: 'Phone verified' })).toBeInTheDocument();
    expect(sessionStorage.getItem('mogzit.signup')).toBeNull();
  });

  it.each(['Find childcare', 'Work as a nanny'])(
    'submits the chosen role and consent: %s',
    async (role) => {
      const fetch = vi.fn().mockImplementation(() => reply(202, { data: challenge, meta: {} }));
      vi.stubGlobal('fetch', fetch);
      open();
      await fillDetails(role);
      await screen.findByLabelText('6-digit code');
      expect(JSON.parse(fetch.mock.calls[0]![1].body)).toMatchObject({
        role: role === 'Find childcare' ? 'family' : 'nanny',
        acceptTerms: true,
      });
    },
  );

  it('shows the masked number and accepts a pasted code', async () => {
    const fetch = vi
      .fn()
      .mockImplementationOnce(() => reply(200, { data: { verified: true }, meta: {} }));
    vi.stubGlobal('fetch', fetch);
    sessionStorage.setItem('mogzit.signup', JSON.stringify({ ...challenge, resendAt: 0 }));
    open('/register/verify');
    expect(screen.getByText('We sent a verification code to your WhatsApp.')).toBeInTheDocument();
    expect(screen.getByText(challenge.maskedPhone)).toBeInTheDocument();
    const code = screen.getByLabelText('6-digit code');
    expect(code).toHaveAttribute('inputmode', 'numeric');
    expect(code).toHaveAttribute('autocomplete', 'one-time-code');
    const user = userEvent.setup();
    await user.click(code);
    await user.paste('123-456');
    expect(code).toHaveValue('123456');
    await user.click(screen.getByRole('button', { name: 'Verify phone' }));
    expect(await screen.findByRole('heading', { name: 'Phone verified' })).toBeInTheDocument();
    expect(JSON.parse(fetch.mock.calls[0]![1].body)).toMatchObject({ code: '123456' });
  });

  it('requests a new code once the cooldown has passed', async () => {
    const fetch = vi.fn().mockImplementation(() => reply(202, { data: challenge, meta: {} }));
    vi.stubGlobal('fetch', fetch);
    sessionStorage.setItem('mogzit.signup', JSON.stringify({ ...challenge, resendAt: 0 }));
    open('/register/verify');
    await userEvent.click(screen.getByRole('button', { name: 'Send a new code' }));
    expect(await screen.findByText('A new code was requested.')).toBeInTheDocument();
    expect(fetch.mock.calls[0]![0]).toMatch(/\/auth\/otp\/resend$/);
    expect(screen.getByRole('button', { name: 'Send a new code' })).toBeDisabled();
  });

  it('does not claim a verified phone on a direct visit to onboarding', async () => {
    open('/onboarding');
    expect(await screen.findByLabelText('Mobile number')).toBeInTheDocument();
  });

  it('resumes the code step after a reload', () => {
    sessionStorage.setItem('mogzit.signup', JSON.stringify({ ...challenge, resendAt: 0 }));
    open('/register/verify');
    expect(screen.getByLabelText('6-digit code')).toBeInTheDocument();
  });

  it('sends a visitor without a pending sign-up back to the form', async () => {
    open('/register/verify');
    expect(await screen.findByLabelText('Mobile number')).toBeInTheDocument();
  });

  it('keeps the entered details when returning from the code step', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockImplementation(() => reply(202, { data: challenge, meta: {} })),
    );
    open();
    const user = await fillDetails();
    await user.click(await screen.findByRole('button', { name: 'Change number' }));
    expect(screen.getByRole('radio', { name: 'Find childcare' })).toBeChecked();
    expect(screen.getByLabelText('Mobile number')).toHaveValue('0911000000');
    expect(JSON.stringify(sessionStorage)).not.toMatch(/911|passphrase/);
  });

  it('validates a field as soon as it is left, and can reveal the password', async () => {
    const user = userEvent.setup();
    open();
    await user.type(screen.getByLabelText('Mobile number'), '12345');
    await user.tab();
    expect(await screen.findByText('Enter an Ethiopian mobile number.')).toBeInTheDocument();
    await user.click(screen.getByRole('checkbox', { name: 'Show password' }));
    expect(screen.getByLabelText('Password')).toHaveAttribute('type', 'text');
  });

  it('reports a network failure', async () => {
    vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new TypeError('offline')));
    open();
    await fillDetails();
    expect(await screen.findByRole('alert')).toHaveTextContent('Check your connection');
  });
});
