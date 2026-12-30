import { expect, test } from '@playwright/test';
import { expectAccessible, expectNoHorizontalOverflow } from './a11y.js';
import { signedInFor } from './session.js';

test.beforeEach(({ page }) => signedInFor(page));

const paths = [
  '/',
  '/register',
  '/explore',
  '/how-it-works',
  '/privacy',
  '/family',
  '/nanny',
  '/admin',
  '/admin/verification',
];

for (const path of paths) {
  test(`${path} is accessible and does not scroll sideways`, async ({ page }) => {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await expectAccessible(page);
    await expectNoHorizontalOverflow(page);
  });
}

test('navigation is a bottom bar on phones and moves up or aside on wider screens', async ({
  page,
}) => {
  const width = page.viewportSize()!.width;
  const height = page.viewportSize()!.height;
  const nav = page.getByRole('navigation', { name: 'Main' });

  await page.goto('/family');
  const sidebar = (await nav.boundingBox())!;
  await page.goto('/');
  const header = (await nav.boundingBox())!;

  if (width < 768) {
    for (const box of [sidebar, header]) {
      expect(box.width).toBe(width);
      expect(Math.round(box.y + box.height)).toBe(height);
    }
  } else {
    expect(sidebar.x).toBe(0);
    expect(sidebar.width).toBe(224);
    expect(header.y).toBeLessThan(100);
  }
});

test('the skip link moves focus to the content', async ({ page }) => {
  await page.goto('/family');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Tab');
  await expect(page.getByRole('link', { name: 'Skip to content' })).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('main')).toBeFocused();
});

test('the shell stays put while the admin code loads', async ({ page }) => {
  let release = () => {};
  const held = new Promise<void>((resolve) => (release = resolve));
  await page.route(/\/assets\/area-.*\.js$/, async (route) => {
    await held;
    await route.continue();
  });
  await page.goto('/admin', { waitUntil: 'commit' });
  const header = page.getByRole('banner');
  const nav = page.getByRole('navigation', { name: 'Main' });
  await expect(page.getByRole('status').filter({ hasText: 'Loading' })).toBeVisible();
  const before = [await header.boundingBox(), await nav.boundingBox()];
  release();
  await expect(page.getByRole('heading', { level: 1, name: 'Overview' })).toBeVisible();
  expect([await header.boundingBox(), await nav.boundingBox()]).toEqual(before);
});
