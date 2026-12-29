import { render, screen } from '@testing-library/react';
import { createMemoryRouter, RouterProvider } from 'react-router';
import { describe, expect, it } from 'vitest';
import { routes } from './router';

const open = (path: string) =>
  render(<RouterProvider router={createMemoryRouter(routes, { initialEntries: [path] })} />);

describe('router', () => {
  it.each([
    ['/', 'Childcare you can evaluate with confidence'],
    ['/nanny/jobs', 'Jobs'],
    ['/admin/payments', 'Payments'],
    ['/missing', 'Page not found'],
  ])('renders %s', async (path, heading) => {
    open(path);
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument();
    expect(screen.getByRole('navigation', { name: 'Main' })).toBeInTheDocument();
  });
});
