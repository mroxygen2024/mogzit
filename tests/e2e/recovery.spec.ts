import { expect, test } from '@playwright/test';
import { expectAccessible, expectNoHorizontalOverflow } from './a11y.js';
import { json, signedOut } from './session.js';

// The API is stubbed: this covers the screens, not the server rules.
test('resets a forgotten password (AUTH-04)', async ({ page }) => {
  await page.route('**/api/v1/auth/**', (route) => {
    const action = route.request().url().split('/').pop();
    if (action === 'refresh') return json(route, 401, signedOut);
    const data =
      action === 'forgot'
        ? {
            challengeId: '00000000-0000-4000-8000-000000000002',
            maskedPhone: '+251 ••• ••• 000',
            expiresInSeconds: 300,
            resendAfterSeconds: 60,
          }
        : action === 'verify'
          ? { resetToken: 'synthetic-token', expiresInSeconds: 600 }
          : { reset: true };
    return json(route, 200, { data, meta: {} });
  });
  const check = async () => {
    await expectAccessible(page);
    await expectNoHorizontalOverflow(page);
  };

  await page.goto('/sign-in');
  await page.getByRole('link', { name: 'Forgot password?' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Reset your password' })).toBeVisible();
  await check();
  await page.getByLabel('Mobile number').fill('0911000000');
  await page.keyboard.press('Enter');

  await expect(page.getByText('Step 2 of 3: enter the code')).toBeVisible();
  await check();
  await page.getByLabel('6-digit code').fill('123456');
  await page.keyboard.press('Enter');

  await expect(page.getByText('Step 3 of 3: new password')).toBeVisible();
  await check();
  await page.getByLabel('New password', { exact: true }).fill('synthetic passphrase');
  await page.getByLabel('Confirm new password').fill('synthetic passphrase');
  await page.keyboard.press('Enter');

  await expect(page.getByRole('heading', { level: 1, name: 'Password changed' })).toBeVisible();
  await check();
});
