import { expect, test, type Page } from '@playwright/test';
import { expectAccessible, expectNoHorizontalOverflow } from './a11y.js';
import { json, signedOut } from './session.js';

const collectErrors = (page: Page) => {
  const errors: string[] = [];
  page.on('console', (message) => {
    // Browsers log the sign-in screen's expected "nobody is signed in" answer.
    const expected = message.location().url.endsWith('/auth/refresh');
    if (message.type() === 'error' && !expected) errors.push(message.text());
  });
  page.on('pageerror', (error) => errors.push(error.message));
  return errors;
};

test('calls to action and footer links lead to real pages', async ({ page }) => {
  await page.route('**/api/v1/auth/refresh', (route) => json(route, 401, signedOut));
  const errors = collectErrors(page);
  await page.goto('/');
  const hrefs = await page
    .locator('main a, footer a, nav a')
    .evaluateAll((links) => [...new Set(links.map((link) => link.getAttribute('href')!))]);
  expect(hrefs).toEqual(expect.arrayContaining(['/explore', '/register', '/sign-in']));
  for (const href of hrefs) {
    await page.goto(href);
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Page not found' })).toHaveCount(0);
  }
  expect(errors).toEqual([]);
});

test('the FAQ works from the keyboard and the page stays accessible', async ({ page }) => {
  await page.goto('/');
  const question = page.locator('summary').filter({ hasText: 'How do payments work?' });
  const answer = page.getByText('You pay the caregiver directly.', { exact: false });
  await expect(answer).toBeHidden();
  await question.focus();
  await page.keyboard.press('Enter');
  await expect(answer).toBeVisible();
  await expectAccessible(page);
  await expectNoHorizontalOverflow(page);
  await page.keyboard.press('Space');
  await expect(answer).toBeHidden();
});

test('the illustration loads and reduced motion stops the entrance', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.goto('/');
  const art = page.getByRole('img', { name: /Illustration of a caregiver/ });
  await expect(art).toHaveJSProperty('complete', true);
  await expect(art).not.toHaveJSProperty('naturalWidth', 0);
  expect(await page.evaluate(() => document.getAnimations().length)).toBe(0);
});
