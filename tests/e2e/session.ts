import type { Page, Route } from '@playwright/test';

export const json = (route: Route, status: number, body: object) =>
  route.fulfill({ status, json: body });

export const session = (role: string) => ({
  data: {
    status: 'authenticated',
    accessToken: 'synthetic-access-token',
    expiresInSeconds: 900,
    user: { id: '00000000-0000-4000-8000-000000000001', name: 'Synthetic Person', role },
  },
  meta: {},
});

export const signedOut = {
  error: { code: 'UNAUTHENTICATED', message: 'x', fieldErrors: {}, requestId: 'r' },
};

/** The API is stubbed: whoever opens a role's area is signed in with that role. */
export async function signedInFor(page: Page) {
  await page.route('**/api/v1/auth/refresh', (route) => {
    const role = new URL(route.request().frame().url()).pathname.split('/')[1]!;
    return ['family', 'nanny', 'admin'].includes(role)
      ? json(route, 200, session(role))
      : json(route, 401, signedOut);
  });
}
