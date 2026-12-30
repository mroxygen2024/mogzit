import { expect, test } from '@playwright/test';
import { expectAccessible, expectNoHorizontalOverflow } from './a11y.js';

// The API is stubbed: this covers the screens, not the server rules.
test('registers and reaches phone verification (AUTH-01)', async ({ page }) => {
  await page.route('**/api/v1/auth/register', (route) =>
    route.fulfill({
      status: 202,
      headers: {
        'access-control-allow-origin': new URL(page.url()).origin,
        'access-control-allow-credentials': 'true',
      },
      json: {
        data: {
          challengeId: '00000000-0000-4000-8000-000000000000',
          maskedPhone: '+251 ••• ••• 000',
          expiresInSeconds: 300,
          resendAfterSeconds: 60,
        },
        meta: {},
      },
    }),
  );
  await page.goto('/register');
  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page.getByText('Accept the Terms and Privacy Notice to continue.')).toBeVisible();
  await expectAccessible(page);
  await expectNoHorizontalOverflow(page);

  await page.getByRole('radio', { name: 'Work as a nanny' }).check();
  await page.getByLabel('Full name').fill('Synthetic Person');
  await page.getByLabel('Mobile number').fill('0911000000');
  await page.getByLabel('Password', { exact: true }).fill('synthetic passphrase');
  await page.getByRole('checkbox', { name: /I agree/ }).check();

  // Reading a notice and coming back keeps what was typed.
  await page.getByRole('main').getByRole('link', { name: 'Terms' }).click();
  await page.goBack();
  await expect(page.getByLabel('Full name')).toHaveValue('Synthetic Person');

  await page.getByRole('button', { name: 'Send code' }).click();
  await expect(page).toHaveURL(/\/register\/verify$/);
  await expect(page.getByLabel('6-digit code')).toBeFocused();
  await expect(page.getByText('We sent a verification code to your WhatsApp.')).toBeVisible();
  await expectAccessible(page);
  await expectNoHorizontalOverflow(page);

  await page.route('**/api/v1/auth/otp/verify', (route) =>
    route.fulfill({
      status: 200,
      headers: {
        'access-control-allow-origin': new URL(page.url()).origin,
        'access-control-allow-credentials': 'true',
      },
      json: { data: { verified: true }, meta: {} },
    }),
  );
  await page.getByLabel('6-digit code').fill('123456');
  await page.getByRole('button', { name: 'Verify phone' }).click();
  await expect(page).toHaveURL(/\/onboarding$/);
  await expectAccessible(page);
  await expectNoHorizontalOverflow(page);
});
