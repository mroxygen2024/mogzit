import { expect, test } from '@playwright/test';
import { expectAccessible, expectNoHorizontalOverflow } from './a11y.js';
import { json, session, signedOut } from './session.js';

// The API is stubbed: this covers the screens, not the server rules.
test('signs in, survives a reload and signs out (AUTH-03)', async ({ page }) => {
  let live = false;
  await page.route('**/api/v1/auth/*', (route) => {
    const action = route.request().url().split('/').pop();
    if (action === 'refresh' && !live) return json(route, 401, signedOut);
    live = action !== 'logout';
    return json(route, 200, live ? session('family') : { data: { signedOut: true }, meta: {} });
  });

  await page.goto('/family/bookings');
  await expect(page).toHaveURL(/\/sign-in$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Sign in to Mogzit' })).toBeVisible();
  await expectAccessible(page);
  await expectNoHorizontalOverflow(page);

  await page.getByLabel('Mobile number').fill('0911000000');
  await page.getByLabel('Password', { exact: true }).fill('synthetic passphrase');
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/family\/bookings$/);

  await page.reload();
  await expect(page.getByRole('heading', { level: 1, name: 'Bookings' })).toBeVisible();
  await expectAccessible(page);
  await expectNoHorizontalOverflow(page);

  await page.getByRole('button', { name: 'Account' }).click();
  await page.getByRole('menuitem', { name: 'Sign out on all devices' }).click();
  await expect(page.getByRole('dialog')).toBeVisible();
  await page.getByRole('button', { name: 'Cancel' }).click();
  await page.getByRole('button', { name: 'Account' }).click();
  await page.getByRole('menuitem', { name: 'Sign out', exact: true }).click();
  await expect(page).toHaveURL(/\/sign-in$/);
});
