import { expect, test } from '@playwright/test';
import { expectAccessible, expectNoHorizontalOverflow } from './a11y.js';

test.use({ baseURL: 'http://localhost:5174' });

test.beforeEach(async ({ page }) => {
  await page.goto('/dev/components');
  await expect(page.getByRole('heading', { level: 1, name: 'Component showcase' })).toBeVisible();
});

test('every component is accessible and fits the screen', async ({ page }) => {
  await expectAccessible(page);
  await expectNoHorizontalOverflow(page);
});

test('the dialog traps focus, closes on Escape and returns focus', async ({ page }) => {
  const opener = page.getByRole('button', { name: 'Open dialog' });
  await opener.focus();
  await page.keyboard.press('Enter');
  const dialog = page.getByRole('dialog', { name: 'Example dialog' });
  await expect(dialog).toBeVisible();
  await expectAccessible(page);
  for (let i = 0; i < 6; i++) {
    await page.keyboard.press('Tab');
    // A native modal may hand focus to the browser chrome, but never to the page behind.
    const escaped = await page.evaluate(
      () => document.activeElement !== document.body && !document.activeElement?.closest('dialog'),
    );
    expect(escaped).toBe(false);
  }
  await page.keyboard.press('Escape');
  await expect(dialog).toBeHidden();
  await expect(opener).toBeFocused();
});

test('destructive confirmation starts on Cancel', async ({ page }) => {
  await page.getByRole('button', { name: 'Delete draft' }).click();
  await expect(page.getByRole('button', { name: 'Cancel' })).toBeFocused();
});

test('the menu and toasts stay on screen and accessible', async ({ page }) => {
  await page.getByRole('button', { name: 'Actions' }).click();
  await expect(page.getByRole('menuitem', { name: 'Edit' })).toBeFocused();
  await expectAccessible(page);
  await expectNoHorizontalOverflow(page);
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Error toast' }).click();
  await expect(page.getByRole('alert').getByText('Could not save')).toBeInViewport();
  await expectAccessible(page);
  await expectNoHorizontalOverflow(page);
});

test('reduced motion turns animation off', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce' });
  const spinner = page.getByRole('button', { name: 'Loading' }).locator('.animate-spin');
  await expect(spinner).toHaveCSS('animation-name', 'none');
});
